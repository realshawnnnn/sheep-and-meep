import CoreImage
import ExpoModulesCore
import Foundation
import ImageIO
import Vision

public final class StickerVisionModule: Module {
  public func definition() -> ModuleDefinition {
    Name("StickerVision")

    AsyncFunction("extractSubject") { (uri: String) throws -> String in
      guard #available(iOS 17.0, *) else {
        throw Exception(name: "UnsupportedOS", description: "Subject extraction requires iOS 17 or later.")
      }
      return try extractSubject(uri: uri)
    }.runOnQueue(.global(qos: .userInitiated))
  }
}

@available(iOS 17.0, *)
private func extractSubject(uri: String) throws -> String {
  guard let url = URL(string: uri), url.isFileURL, url.path.hasPrefix("/"),
        (url.host ?? "").isEmpty, url.query == nil, url.fragment == nil,
        let source = CIImage(contentsOf: url, options: [.applyOrientationProperty: false]),
        !source.extent.isEmpty else {
    throw Exception(name: "InvalidImage", description: "Expected a readable local image file URI.")
  }

  // Vision needs an upright image. Skia decodes the original pixel grid without EXIF rotation.
  let orientation = (source.properties[kCGImagePropertyOrientation as String] as? NSNumber)?.int32Value ?? 1
  let transform = source.orientationTransform(forExifOrientation: orientation)
  let upright = source.transformed(by: transform)
  let handler = VNImageRequestHandler(ciImage: upright, options: [:])
  let request = VNGenerateForegroundInstanceMaskRequest()
  try handler.perform([request])
  guard let observation = request.results?.first, !observation.allInstances.isEmpty else {
    throw Exception(name: "NoSubject", description: "Vision found no foreground subject.")
  }

  let pixels = try observation.generateScaledMaskForImage(forInstances: observation.allInstances, from: handler)
  let mask = CIImage(cvPixelBuffer: pixels).transformed(by: transform.inverted())
  guard mask.extent == source.extent else {
    throw Exception(name: "InvalidMask", description: "The foreground mask does not match the image dimensions.")
  }

  let cutout = source.applyingFilter("CIBlendWithMask", parameters: [
    kCIInputMaskImageKey: mask,
    kCIInputBackgroundImageKey: CIImage(color: .clear).cropped(to: source.extent)
  ])
  let context = CIContext()
  guard let colorSpace = CGColorSpace(name: CGColorSpace.sRGB) else {
    throw Exception(name: "ImageEncodingFailed", description: "Could not create the PNG color space.")
  }
  // Reduce alpha to one pixel before writing the PNG, including for fully transparent inputs.
  let maximum = cutout.applyingFilter("CIAreaMaximum", parameters: [
    kCIInputExtentKey: CIVector(cgRect: source.extent)
  ])
  let pixel = CGRect(x: 0, y: 0, width: 1, height: 1)
  var rgba = [UInt8](repeating: 0, count: 4)
  context.render(maximum, toBitmap: &rgba, rowBytes: 4, bounds: pixel, format: .RGBA8, colorSpace: colorSpace)
  guard rgba[3] > 0 else {
    throw Exception(name: "EmptyMask", description: "The foreground mask contains no visible pixels.")
  }

  let output = URL.cachesDirectory.appendingPathComponent("StickerVision-\(UUID().uuidString).png")
  try context.writePNGRepresentation(of: cutout, to: output, format: .RGBA8, colorSpace: colorSpace)
  return output.absoluteString
}
