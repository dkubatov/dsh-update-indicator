# dsh-update-indicator

A DeepSeek Harness Web UI bundle that indicates when a newer DSH release is
available on npm's `latest` channel.

Status: release candidate `0.1.0-rc.1`. The Web UI is localized in English and
Chinese: it follows the DSH interface language and falls back to English for
other interface languages.

## English

The bundle adds an additive action to the sidebar footer and a **DSH updates**
row to **Settings → General**. Activating the sidebar action opens a details
dialog with the current and latest versions, the last check time, a **Check
now** button, an npm link, and manual update guidance.

In DSH 0.3 the General row appears in the **Version and updates** group; in DSH
0.2.2 it appears in the General preferences list.

The plugin only reads the npm `latest` manifest for `@deepseek-ai/dsh` and
compares it with the installed host version from
`window.__DSH_BOOT__.release.version`. It never monitors the `next` channel,
downloads packages, installs updates, changes DSH, or restarts DSH. Manual
updates always remain the user's action.

- Installation and rollback: [docs/INSTALL.md](docs/INSTALL.md)
- States, cadence, cache, and manual update guidance: [docs/USAGE.md](docs/USAGE.md)
- Checks and CI scope limitation: [docs/CI.md](docs/CI.md)

### Compatibility

Only versions actually loaded in an isolated DSH profile are listed here.

| DSH version | Result |
| --- | --- |
| `0.2.2-rc.5` | Verified: isolated profile composed the plugin row and the boot page served the Client bundle (HTTP 200). |
| `0.3.0-rc.4` | Verified: host config loaded, plugin row composed, and Client bundle served. |

The bundle declares its supported range in `package.json` under `engines.dsh`.

## Русский

Плагин добавляет действие в нижнюю часть боковой панели Web и строку
**Обновления DSH** в раздел **Настройки → Общие**. Нажатие на действие в
боковой панели открывает окно с текущей и последней версиями, временем
последней проверки, кнопкой **Проверить сейчас**, ссылкой на npm и
инструкцией по ручному обновлению.

Статус: кандидат в релизы `0.1.0-rc.1`. Интерфейс локализован на английский и
китайский: выбирается язык интерфейса DSH, для остальных языков используется
английский.

В DSH 0.3 строка в настройках находится в группе **Version and updates**, а в
DSH 0.2.2 — в списке общих параметров.

Плагин проверяет только манифест npm `latest` для `@deepseek-ai/dsh` и
сравнивает его с установленной версией хоста из
`window.__DSH_BOOT__.release.version`. Он не отслеживает канал `next`, не
скачивает пакеты, не устанавливает обновления, не изменяет DSH и не
перезапускает его. Обновление всегда выполняется вручную.

- Установка и откат: [docs/INSTALL.md](docs/INSTALL.md)
- Состояния, периодичность, кэш и ручное обновление: [docs/USAGE.md](docs/USAGE.md)
- Проверки и ограничение CI: [docs/CI.md](docs/CI.md)

### Совместимость

В таблице указаны только версии, которые реально загружены в изолированном
профиле DSH.

| Версия DSH | Результат |
| --- | --- |
| `0.2.2-rc.5` | Проверено: изолированный профиль собрал строку плагина, стартовая страница отдала Client-бандл (HTTP 200). |
| `0.3.0-rc.4` | Проверено: конфигурация хоста загружена, строка плагина собрана, Client-бандл отдан сервером. |

Поддерживаемый диапазон объявлен в `package.json` в поле `engines.dsh`.

## License

MIT. See [LICENSE](LICENSE).
