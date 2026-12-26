import UIKit
import XCTest

/// The raw pictures of the App Store (scripts/store-shots.sh, store/render.mjs): the six scenes of store/texts.mjs from the previews of the page (`MATGAME_QUERY`,
/// debug builds only), a short series of each, of which store/render.mjs takes the one named there. Never part of the usual tests: they need STORE_SHOTS=1.
final class StoreScreenshotTests: GameTestCase {
    override func setUpWithError() throws {
        try super.setUpWithError()
        try XCTSkipUnless(ProcessInfo.processInfo.environment["STORE_SHOTS"] == "1", "the pictures of the App Store: scripts/store-shots.sh")
        // XCTest waits five minutes at the end of every UI test for crash reports that never come on the Mac mini
        let nothing: @convention(block) (AnyObject) -> Void = { _ in }
        if let method = class_getClassMethod(XCTestCase.self, NSSelectorFromString("waitForPendingCrashReports")) {
            method_setImplementation(method, imp_implementationWithBlock(nothing))
        }
    }

    func testFlight() { fly("flight", "preview=1&store&mission=0&t=37", after: 6) }
    func testBoss() { fly("boss", "preview=1&store&mission=3&t=133", after: 9) }
    func testRadio() { fly("radio", "preview=1&store&mission=1&t=24", after: 6) }
    func testArena() { fly("arena", "preview=1&store&mode=Battle&t=8", after: 6) }

    func testMap() {
        launch(query: "preview=map&store")
        wait(6)
        picture("map", 1)
    }

    func testHangar() {
        launch(query: "preview=hangar&store")
        wait(6)
        picture("hangar", 1)
    }

    /// A flight, steered and firing: every second a picture.
    private func fly(_ scene: String, _ query: String, after seconds: TimeInterval) {
        launch(query: query)
        wait(seconds)
        let fire = app.coordinate(withNormalizedOffset: CGVector(dx: 0.91, dy: 0.81))
        let stick = app.coordinate(withNormalizedOffset: CGVector(dx: 0.12, dy: 0.72))
        for number in 1...8 {
            if number.isMultiple(of: 3) {
                stick.press(forDuration: 0.1, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: number == 3 ? 0.17 : 0.07, dy: 0.66)))
            }
            fire.tap()
            picture(scene, number)
        }
    }

    private func picture(_ scene: String, _ number: Int) {
        guard let dir = ProcessInfo.processInfo.environment["SCREENSHOT_DIR"] else { return }
        let device = UIDevice.current.userInterfaceIdiom == .pad ? "ipad" : "iphone"
        let file = URL(fileURLWithPath: dir).appendingPathComponent("store-\(device)-de-\(scene)-\(number).png")
        XCTAssertNoThrow(try Self.upright(XCUIScreen.main.screenshot()).write(to: file), "the picture was not saved: is the disk full?")
    }

    /// The screen as a person sees it: a device held across gives its picture as the upright panel.
    private static func upright(_ screenshot: XCUIScreenshot) -> Data {
        let image = screenshot.image
        let format = UIGraphicsImageRendererFormat()
        format.scale = image.scale
        if image.size.width > image.size.height {
            return UIGraphicsImageRenderer(size: image.size, format: format).pngData { _ in image.draw(at: .zero) }
        }

        let size = CGSize(width: image.size.height, height: image.size.width)
        return UIGraphicsImageRenderer(size: size, format: format).pngData { context in
            context.cgContext.translateBy(x: 0, y: size.height)
            context.cgContext.rotate(by: -.pi / 2)
            image.draw(at: .zero)
        }
    }
}
