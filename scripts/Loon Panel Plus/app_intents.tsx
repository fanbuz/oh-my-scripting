import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"
import { testCurrent } from "./loon"

export const PanelAction = AppIntentManager.register({
  name: "LoonPlusPanelAction",
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ action }: { action: string }) => {
    Storage.remove("loonplus.note")
    if (action === "test") {
      try {
        await testCurrent()
      } catch (e) {
        Storage.set("loonplus.note", { t: Date.now(), text: (e as Error).message })
      }
    } else if (action === "refresh") {
      Storage.set("loonplus.force", true)
    }
    Widget.reloadAll()
  },
})
