import asyncio
import os
import edge_tts

os.makedirs('public/audio', exist_ok=True)

async def generate():
    print("Generating granddaughter.mp3...")
    # 1. 다정한 손녀 (10세 미만 여아 톤: 고음 피치 + 발랄한 속도)
    await edge_tts.Communicate(
        text="할머니, 할아버지! 오늘 약 잊지 말고 꼭 챙겨 드세요~ 사랑해요!",
        voice="ko-KR-SunHiNeural",
        pitch="+35Hz",
        rate="+10%"
    ).save("public/audio/granddaughter.mp3")

    print("Generating grandson.mp3...")
    # 2. 씩씩한 손자 (10세 미만 남아 톤: 청량한 남아 피치 + 씩씩한 속도)
    await edge_tts.Communicate(
        text="할아버지! 오늘 씩씩하게 약 드실 시간이에요! 제가 응원할게요!",
        voice="ko-KR-InJoonNeural",
        pitch="+28Hz",
        rate="+10%"
    ).save("public/audio/grandson.mp3")

    print("Generating default_voice.mp3...")
    # 3. 기본 다정 목소리 (성인 여성 안내원 톤: 표준 피치)
    await edge_tts.Communicate(
        text="안녕하세요. 다정이 복약 시간입니다. 처방받으신 약을 복용해 주세요.",
        voice="ko-KR-SunHiNeural",
        pitch="+0Hz",
        rate="+0%"
    ).save("public/audio/default_voice.mp3")

    print("All audio files generated successfully!")

if __name__ == "__main__":
    asyncio.run(generate())
