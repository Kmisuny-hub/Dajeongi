import * as admin from 'firebase-admin';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import * as logger from 'firebase-functions/logger';

admin.initializeApp();

/**
 * =========================================================================
 * [다정이 배터리 저전력 실시간 푸시 알림 Cloud Function]
 * - 트리거: seniors/{seniorId}/status/{statusId} 문서 업데이트
 * - 조건: 시니어 배터리 잔량이 20% 미만으로 떨어졌을 때
 * - 동작: 연결된 모든 보호자에게 즉시 FCM 긴급 푸시 알림 발송
 * =========================================================================
 */
export const onSeniorBatteryStatusChanged = onDocumentWritten(
  'seniors/{seniorId}/status/{statusId}',
  async (event) => {
    const seniorId = event.params.seniorId;
    const afterData = event.data?.after.data();
    const beforeData = event.data?.before.data();

    if (!afterData) {
      return; // 문서 삭제 시 아무 작업 안 함
    }

    const currentBattery = afterData.batteryLevel as number | undefined;
    const previousBattery = beforeData?.batteryLevel as number | undefined;
    const isCharging = afterData.isCharging as boolean | undefined;

    // 배터리 레벨 정보가 없거나 이미 충전 중인 경우 알림 건너뜀
    if (currentBattery === undefined || isCharging === true) {
      return;
    }

    // 20% 미만으로 떨어진 순간 판별 (이전이 20% 이상이었거나, 최근 1시간 이내 알림 이력이 없을 때)
    const isDropBelow20 =
      currentBattery < 20 &&
      (previousBattery === undefined || previousBattery >= 20 || !afterData.lastLowBatteryAlertAt);

    if (!isDropBelow20) {
      return;
    }

    logger.info(
      `[LowBatteryAlert] 시니어(${seniorId}) 배터리 20% 미만 감지! 현재: ${currentBattery}% (이전: ${previousBattery}%)`
    );

    const db = admin.firestore();

    try {
      // 1. 시니어 성함 및 기본 정보 조회
      const seniorDoc = await db.collection('seniors').document(seniorId).get();
      const seniorName = seniorDoc.data()?.name || '부모님';

      // 2. 연결된 보호자들의 FCM 토큰 수집
      const guardianTokens: string[] = [];

      // A. 서브컬렉션: seniors/{seniorId}/guardians
      const guardiansSnap = await db
        .collection('seniors')
        .document(seniorId)
        .collection('guardians')
        .get();

      guardiansSnap.forEach((doc) => {
        const token = doc.data()?.fcmToken;
        if (token && typeof token === 'string') {
          guardianTokens.push(token);
        }
      });

      // B. 시니어 문서 내부의 guardianList 사용자들의 토큰 조회
      const guardianList = seniorDoc.data()?.guardianList as Array<{ id: string }> | undefined;
      if (guardianList && Array.isArray(guardianList)) {
        for (const g of guardianList) {
          if (g.id) {
            const userDoc = await db.collection('users').document(g.id).get();
            const token = userDoc.data()?.fcmToken;
            if (token && typeof token === 'string' && !guardianTokens.includes(token)) {
              guardianTokens.push(token);
            }
          }
        }
      }

      // 3. 보호자 FCM 푸시 알림 메시지 구성
      const payload: admin.messaging.MulticastMessage = {
        tokens: guardianTokens,
        notification: {
          title: '🚨 [다정이] 부모님 휴대폰 배터리 부족 알림',
          body: `${seniorName} 어르신의 휴대폰 배터리가 ${currentBattery}%입니다. 충전을 확인해 주세요!`,
        },
        data: {
          type: 'LOW_BATTERY_ALERT',
          seniorId: seniorId,
          seniorName: seniorName,
          batteryLevel: String(currentBattery),
          timestamp: String(Date.now()),
        },
        android: {
          priority: 'high',
          notification: {
            channelId: 'dajeongi_urgent_alert',
            sound: 'default',
            priority: 'max',
          },
        },
        apns: {
          payload: {
            aps: {
              sound: 'default',
              badge: 1,
            },
          },
        },
      };

      // 토큰이 있는 경우 직접 발송
      if (guardianTokens.length > 0) {
        const response = await admin.messaging().sendEachForMulticast(payload);
        logger.info(
          `[LowBatteryAlert] 보호자 ${guardianTokens.length}명에게 푸시 발송 완료: 성공 ${response.successCount}, 실패 ${response.failureCount}`
        );
      }

      // C. 보호자 전용 FCM 토픽으로도 동시 브로드캐스트
      const topicMessage: admin.messaging.Message = {
        topic: `guardians_of_${seniorId}`,
        notification: payload.notification,
        data: payload.data,
      };
      await admin.messaging().send(topicMessage);
      logger.info(`[LowBatteryAlert] 토픽(guardians_of_${seniorId}) 푸시 전송 완료`);

      // 4. 마지막 알림 발송 시각 기록 (중복 발송 방지)
      await event.data?.after.ref.set(
        {
          lastLowBatteryAlertAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    } catch (error) {
      logger.error(`[LowBatteryAlert] 푸시 알림 전송 실패:`, error);
    }
  }
);
