import MatGameShell
import SwiftUI

/// VectorWings for iPhone and iPad: the browser part of the game inside the MatGame shell (MatGame ios/MatGameShell). Online against a MatGame
/// master (default games.rltx.de, Info.plist MatGameDefaultServer), offline with the crew through the page's own room (src/client/net/local.js).
@main
struct VectorWingsApp: App {
    var body: some Scene {
        WindowGroup {
            MatGameView(options: ShellOptions(
                gameId: "vectorwings",
                title: "VectorWings",
                background: UIColor(red: 15 / 255, green: 23 / 255, blue: 38 / 255, alpha: 1)))
        }
    }
}
