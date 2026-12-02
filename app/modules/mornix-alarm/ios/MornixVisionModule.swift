import ExpoModulesCore
import ImageIO
import Vision
import UIKit

public class MornixVisionModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MornixVision")

    AsyncFunction("classifyImage") { (uri: String) -> [[String: Any]] in
      let imageURL = self.resolveImageURL(uri)

      guard let image = UIImage(contentsOfFile: imageURL.path),
        let cgImage = image.cgImage
      else {
        throw NSError(
          domain: "MornixVision",
          code: 404,
          userInfo: [
            NSLocalizedDescriptionKey: "Could not load image for classification"
          ]
        )
      }

      let request = VNClassifyImageRequest()
      let handler = VNImageRequestHandler(cgImage: cgImage, orientation: self.cgOrientation(from: image.imageOrientation))

      try handler.perform([request])

      let observations = (request.results ?? [])
        .prefix(16)
        .map { observation in
          [
            "label": observation.identifier,
            "confidence": Double(observation.confidence)
          ] as [String: Any]
        }

      return observations
    }
  }

  private func resolveImageURL(_ uri: String) -> URL {
    if let url = URL(string: uri), url.isFileURL {
      return url
    }

    if let url = URL(string: uri), url.scheme == nil {
      return URL(fileURLWithPath: uri)
    }

    return URL(fileURLWithPath: uri.replacingOccurrences(of: "file://", with: ""))
  }

  private func cgOrientation(from imageOrientation: UIImage.Orientation) -> CGImagePropertyOrientation {
    switch imageOrientation {
    case .up:
      return .up
    case .down:
      return .down
    case .left:
      return .left
    case .right:
      return .right
    case .upMirrored:
      return .upMirrored
    case .downMirrored:
      return .downMirrored
    case .leftMirrored:
      return .leftMirrored
    case .rightMirrored:
      return .rightMirrored
    @unknown default:
      return .up
    }
  }
}
