import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const resources = {
  en: {
    translation: {
      "common": {
        "explorer": "Explorer",
        "memory": "Memory",
        "save": "Save",
        "export": "Export",
        "polish": "Polish",
        "continue": "Continue"
      }
    }
  },
  "zh-CN": {
    translation: {
      "common": {
        "explorer": "资源管理器",
        "memory": "记忆库",
        "save": "保存",
        "export": "导出",
        "polish": "润色",
        "continue": "续写"
      }
    }
  }
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: "zh-CN", // Default to Chinese for this user
    fallbackLng: "en",
    interpolation: {
      escapeValue: false
    }
  });

export default i18n;
