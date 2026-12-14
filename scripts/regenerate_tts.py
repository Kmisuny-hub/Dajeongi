import asyncio
import edge_tts

async def regenerate():
    # 1. 다정한 손녀 (피치 과도 왜곡 제거: +16Hz, 유치원생 애교 구어체 억양)
    await edge_tts.Communicate(
        text="할머니이~! 오늘 약 잊지 말고 꼭 챙겨 드셔야 해요, 사랑해요~!",
        voice="ko-KR-SunHiNeural",
        pitch="+16Hz",
        rate="+5%"
    ).save("public/audio/granddaughter.mp3")

    # 2. 씩씩한 손자 (피치 과도 왜곡 제거: +12Hz, 활기찬 남아 억양)
    await edge_tts.Communicate(
        text="할아버지! 오늘 씩씩하게 약 꿀꺽 드실 시간이에요! 제가 응원할게요!",
        voice="ko-KR-InJoonNeural",
        pitch="+12Hz",
        rate="+5%"
    ).save("public/audio/grandson.mp3")

asyncio.run(regenerate())
print("Regeneration complete!")
