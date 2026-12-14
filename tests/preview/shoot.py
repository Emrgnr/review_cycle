import sys, asyncio
from playwright.async_api import async_playwright
OUT = sys.argv[1]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/opt/pw-browsers/chromium-1243/chrome-linux64/chrome")
        pg = await b.new_page(viewport={"width": 1180, "height": 900})
        logs = []
        pg.on("console", lambda m: logs.append(m.text))
        pg.on("pageerror", lambda e: logs.append("PAGEERROR " + str(e)))
        await pg.goto("file:///home/claude/review-cycle/tests/preview/page.html")
        await pg.wait_for_function("window.ready || window.err")
        err = await pg.evaluate("window.err")
        if err: print(err); return
        await pg.screenshot(path=f"{OUT}/1_list.png", clip={"x":0,"y":0,"width":330,"height":900})
        # 재시험 팝업 (졸업 섹션 펼치기)
        await pg.locator(".rv-section-head", has_text="졸업").click()
        await pg.locator(".rv-row", has_text="이진 탐색").get_by_role("button", name="재시험").click()
        await pg.screenshot(path=f"{OUT}/2_popover.png", clip={"x":0,"y":420,"width":330,"height":480})
        await pg.mouse.click(700, 50)
        print("popover closed:", await pg.locator(".rv-pop").count() == 0)
        # 시험 보기
        await pg.locator(".rv-row", has_text="가상 함수 테이블").get_by_role("button", name="시험 보기").click()
        long = ("virtual 함수가 있는 클래스는 컴파일러가 함수 주소 표(vtable)를 만든다.\n객체는 그 표를 가리키는 포인터(vptr)를 가지고, 생성자에서 설정된다.\n\n"
                "부모 포인터로 virtual 함수를 호출하면, 포인터의 타입이 아니라 실제 객체의 vptr을 따라가서 표에 적힌 함수를 실행한다. 그래서 자식이 재정의한 함수가 불린다.\n\n"
                "대신 객체마다 포인터 하나만큼 커지고, 호출할 때 한 번 더 거쳐 가는 비용이 있다. 부모 포인터로 delete 할 수 있으려면 소멸자도 virtual 이어야 한다.\n"
                "다중 상속이면 vptr이 여러 개 생길 수 있고, 생성자 안에서 virtual 함수를 부르면 아직 자식 부분이 만들어지지 않아서 부모 버전이 불린다.")
        await pg.get_by_role("button", name="제출").click()
        await pg.screenshot(path=f"{OUT}/3_write_empty_error.png", clip={"x":330,"y":0,"width":850,"height":520})
        await pg.fill("textarea.rv-answer", long)
        await pg.dispatch_event("textarea.rv-answer", "input")
        await pg.wait_for_timeout(800)
        await pg.screenshot(path=f"{OUT}/4_write.png", clip={"x":330,"y":0,"width":850,"height":720})
        await pg.get_by_role("button", name="제출").click()
        await pg.screenshot(path=f"{OUT}/5_judge.png", clip={"x":330,"y":0,"width":850,"height":760})
        await pg.locator("button.rv-verdict-pass").click()
        await pg.wait_for_timeout(100)
        await pg.screenshot(path=f"{OUT}/6_done.png", full_page=False)
        # 검증 기록 보기
        await pg.locator(".rv-row", has_text="스마트 포인터").get_by_role("button", name="기록 3개").click()
        await pg.screenshot(path=f"{OUT}/7_history.png")
        await pg.keyboard.press("Escape")
        await pg.evaluate("document.querySelector('.modal-container')?.remove()")
        # 다크
        await pg.evaluate("document.body.classList.add('theme-dark')")
        await pg.screenshot(path=f"{OUT}/8_dark.png", clip={"x":0,"y":0,"width":330,"height":900})
        print("\n".join(logs[-15:]))
        await b.close()
asyncio.run(main())
