// Regenerate on macOS after changing Simplified Chinese translations.
// swift scripts/traditional.swift > src/i18n/characters.js
import Foundation
let paths = ["src/i18n/zh", "src/mock"]
var chars = Set<Character>()
for path in paths {
    for file in try FileManager.default.contentsOfDirectory(atPath: path) where file.hasSuffix(".js") {
        let source = try String(contentsOfFile: path + "/" + file, encoding: .utf8)
        chars.formUnion(source.filter { $0 >= "一" && $0 <= "鿿" })
    }
}
let pairs = chars.sorted().compactMap { c -> String? in
    let text = String(c)
    guard let other = text.applyingTransform(StringTransform("Simplified-Traditional"), reverse: false), other != text else { return nil }
    return text + other
}
print("// Generated from the project's vocabulary by scripts/traditional.swift")
print("export default '" + pairs.joined() + "'")
