import ExpoModulesCore

public class MornixPoseModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MornixPose")

    View(MornixPushUpCameraView.self) {
      Events("onBodyStateChange", "onRepCountChange", "onCompleted", "onError")

      Prop("targetCount") { (view, targetCount: Int?) in
        view.targetCount = max(1, targetCount ?? 15)
      }
    }

    View(MornixStretchCameraView.self) {
      Events("onPoseStateChange", "onError")

      Prop("exerciseId") { (view, exerciseId: String?) in
        view.setExerciseId(exerciseId ?? "standing-side-bend")
      }

      Prop("side") { (view, side: String?) in
        view.setSide(side ?? "right")
      }

      Prop("paused") { (view, paused: Bool?) in
        view.setPaused(paused ?? false)
      }

      Prop("cameraPosition") { (view, cameraPosition: String?) in
        view.setCameraPosition(cameraPosition ?? "front")
      }
    }
  }
}
