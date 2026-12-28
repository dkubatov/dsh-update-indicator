/**
 * Browser half of dsh-update-indicator.
 *
 * The module reads the installed DSH version from window.__DSH_BOOT__,
 * checks the npm `latest` manifest for @deepseek-ai/dsh, and contributes an
 * additive sidebar footer action, a General Settings row, and a details dialog.
 * It never downloads, installs, or restarts DSH and never inspects `next`.
 */
(function () {
  'use strict'

  const PACKAGE_NAME = 'dsh-update-indicator'
  const LOCALE_NS = 'dsh-update-indicator'
  const REGISTRY_LATEST_URL = 'https://registry.npmjs.org/@deepseek-ai%2fdsh/latest'
  const NPM_PACKAGE_URL = 'https://www.npmjs.com/package/@deepseek-ai/dsh'
  const CACHE_KEY = 'dsh-update-indicator:last-success:v1'
  const POLL_INTERVAL_MS = 6 * 60 * 60 * 1000
  const STALE_AFTER_MS = 24 * 60 * 60 * 1000
  const REQUEST_TIMEOUT_MS = 10 * 1000
  let React

  const zh = {
    'action.aria': '{status}。当前版本 {current}，最新版本 {latest}。打开更新详情。',
    'action.label': '更新状态',
    'action.updateAvailable': '有可用更新',
    'action.upToDate': '已是最新',
    'action.checking': '检查中…',
    'action.error': '检查失败',
    'action.unknown': '状态不可用',
    'dialog.title': 'DSH 更新状态',
    'dialog.close': '关闭',
    'dialog.current': '当前版本',
    'dialog.latest': '最新版本',
    'dialog.checked': '上次检查',
    'dialog.never': '从未',
    'dialog.unknown': '未知',
    'dialog.guidanceTitle': '手动更新',
    'dialog.guidance': '请通过 npm 手动更新，然后自行重启 DSH。此插件不会下载、安装或重启任何内容。',
    'dialog.commandIntro': '如果 DSH 是通过 npm 全局安装的，请运行：',
    'dialog.command': 'npm install -g @deepseek-ai/dsh@latest',
    'dialog.npmLink': '在 npm 上打开 @deepseek-ai/dsh',
    'dialog.npmLinkAria': '在新标签页中打开 npm 上的 @deepseek-ai/dsh 包',
    'dialog.stale': '上次成功检查已超过 24 小时。',
    'dialog.checkNow': '立即检查',
    'dialog.checking': '检查中…',
    'dialog.partialError': '上次检查失败，当前显示上次成功检查的结果。',
    'status.updateAvailable': 'npm latest 上有更新的 DSH 版本。',
    'status.upToDate': '当前 DSH 安装与 npm latest 一致。',
    'status.checking': '正在检查 npm latest…',
    'status.error': '无法检查 npm latest。',
    'status.unknown': '无法确定已安装的 DSH 版本，因此无法判断更新状态。',
    'error.network': '连接 npm registry 时发生网络错误。',
    'error.timeout': 'npm registry 未及时响应。',
    'error.http': 'npm registry 返回 HTTP {status}。',
    'error.invalid': 'npm registry 返回了意外响应。',
    'settings.title': 'DSH 更新',
    'settings.description': '检查 npm latest 是否有更新的 DSH 版本。此插件不会下载、自动更新或重启 DSH。',
    'settings.current': '当前版本',
    'settings.latest': '最新版本',
    'settings.checked': '上次检查',
    'settings.checkNow': '立即检查',
    'settings.checking': '检查中…',
    'settings.npm': '在 npm 上查看',
    'settings.npmAria': '在新标签页中打开 npm 上的 @deepseek-ai/dsh 包',
  }

  const en = {
    'action.aria': '{status}. Current {current}, latest {latest}. Open update details.',
    'action.label': 'Update status',
    'action.updateAvailable': 'Update available',
    'action.upToDate': 'Up to date',
    'action.checking': 'Checking…',
    'action.error': 'Update check failed',
    'action.unknown': 'Status unavailable',
    'dialog.title': 'DSH update status',
    'dialog.close': 'Close',
    'dialog.current': 'Current version',
    'dialog.latest': 'Latest version',
    'dialog.checked': 'Last checked',
    'dialog.never': 'Never',
    'dialog.unknown': 'Unknown',
    'dialog.guidanceTitle': 'Manual update',
    'dialog.guidance': 'Update manually with npm, then restart DSH yourself. This plugin never downloads, installs, or restarts anything.',
    'dialog.commandIntro': 'If DSH was installed globally with npm, run:',
    'dialog.command': 'npm install -g @deepseek-ai/dsh@latest',
    'dialog.npmLink': 'Open @deepseek-ai/dsh on npm',
    'dialog.npmLinkAria': 'Open the @deepseek-ai/dsh package on npm in a new tab',
    'dialog.stale': 'The last successful check was more than 24 hours ago.',
    'dialog.checkNow': 'Check now',
    'dialog.checking': 'Checking…',
    'dialog.partialError': 'The last check failed; showing the last successful result.',
    'status.updateAvailable': 'A newer DSH release is available on npm latest.',
    'status.upToDate': 'This DSH installation is current with npm latest.',
    'status.checking': 'Checking npm latest…',
    'status.error': 'Could not check npm latest.',
    'status.unknown': 'The installed DSH version is unavailable, so update status cannot be determined.',
    'error.network': 'Network error while contacting the npm registry.',
    'error.timeout': 'The npm registry did not respond in time.',
    'error.http': 'The npm registry returned HTTP {status}.',
    'error.invalid': 'The npm registry returned an unexpected response.',
    'settings.title': 'DSH updates',
    'settings.description': 'Checks npm latest for a newer DSH release. This plugin never downloads, auto-updates, or restarts DSH.',
    'settings.current': 'Current version',
    'settings.latest': 'Latest version',
    'settings.checked': 'Last checked',
    'settings.checkNow': 'Check now',
    'settings.checking': 'Checking…',
    'settings.npm': 'View on npm',
    'settings.npmAria': 'Open the @deepseek-ai/dsh package on npm in a new tab',
  }

  const ja = {
    'action.aria': '{status}。現在のバージョン {current}、最新バージョン {latest}。更新の詳細を開きます。',
    'action.label': '更新状態',
    'action.updateAvailable': '更新があります',
    'action.upToDate': '最新です',
    'action.checking': '確認中…',
    'action.error': '更新確認に失敗しました',
    'action.unknown': '状態を取得できません',
    'dialog.title': 'DSH の更新状態',
    'dialog.close': '閉じる',
    'dialog.current': '現在のバージョン',
    'dialog.latest': '最新バージョン',
    'dialog.checked': '最終確認',
    'dialog.never': 'なし',
    'dialog.unknown': '不明',
    'dialog.guidanceTitle': '手動更新',
    'dialog.guidance': 'npm で手動更新してから、DSH を自分で再起動してください。このプラグインは何もダウンロード、インストール、再起動しません。',
    'dialog.commandIntro': 'DSH を npm でグローバルにインストールした場合は、次を実行してください:',
    'dialog.command': 'npm install -g @deepseek-ai/dsh@latest',
    'dialog.npmLink': 'npm で @deepseek-ai/dsh を開く',
    'dialog.npmLinkAria': '新しいタブで npm の @deepseek-ai/dsh パッケージを開く',
    'dialog.stale': '最後に確認に成功してから 24 時間以上経過しています。',
    'dialog.checkNow': '今すぐ確認',
    'dialog.checking': '確認中…',
    'dialog.partialError': '前回の確認は失敗しました。最後に成功した結果を表示しています。',
    'status.updateAvailable': 'npm latest に新しい DSH リリースがあります。',
    'status.upToDate': 'この DSH のインストールは npm latest と同じです。',
    'status.checking': 'npm latest を確認中…',
    'status.error': 'npm latest を確認できませんでした。',
    'status.unknown': 'インストールされている DSH のバージョンを取得できないため、更新状態を判定できません。',
    'error.network': 'npm レジストリへの接続中にネットワークエラーが発生しました。',
    'error.timeout': 'npm レジストリが時間内に応答しませんでした。',
    'error.http': 'npm レジストリが HTTP {status} を返しました。',
    'error.invalid': 'npm レジストリから予期しない応答が返されました。',
    'settings.title': 'DSH の更新',
    'settings.description': 'npm latest に新しい DSH リリースがあるか確認します。このプラグインはダウンロード、自動更新、DSH の再起動を行いません。',
    'settings.current': '現在のバージョン',
    'settings.latest': '最新バージョン',
    'settings.checked': '最終確認',
    'settings.checkNow': '今すぐ確認',
    'settings.checking': '確認中…',
    'settings.npm': 'npm で表示',
    'settings.npmAria': '新しいタブで npm の @deepseek-ai/dsh パッケージを開く',
  }

  const es = {
    'action.aria': '{status}. Versión actual {current}, última {latest}. Abrir detalles de actualización.',
    'action.label': 'Estado de actualización',
    'action.updateAvailable': 'Actualización disponible',
    'action.upToDate': 'Actualizado',
    'action.checking': 'Comprobando…',
    'action.error': 'Error al comprobar actualizaciones',
    'action.unknown': 'Estado no disponible',
    'dialog.title': 'Estado de actualización de DSH',
    'dialog.close': 'Cerrar',
    'dialog.current': 'Versión actual',
    'dialog.latest': 'Última versión',
    'dialog.checked': 'Última comprobación',
    'dialog.never': 'Nunca',
    'dialog.unknown': 'Desconocida',
    'dialog.guidanceTitle': 'Actualización manual',
    'dialog.guidance': 'Actualiza manualmente con npm y reinicia DSH tú mismo. Este plugin nunca descarga, instala ni reinicia nada.',
    'dialog.commandIntro': 'Si DSH se instaló globalmente con npm, ejecuta:',
    'dialog.command': 'npm install -g @deepseek-ai/dsh@latest',
    'dialog.npmLink': 'Abrir @deepseek-ai/dsh en npm',
    'dialog.npmLinkAria': 'Abrir el paquete @deepseek-ai/dsh en npm en una nueva pestaña',
    'dialog.stale': 'La última comprobación correcta fue hace más de 24 horas.',
    'dialog.checkNow': 'Comprobar ahora',
    'dialog.checking': 'Comprobando…',
    'dialog.partialError': 'La última comprobación falló; se muestra el último resultado correcto.',
    'status.updateAvailable': 'Hay una versión más reciente de DSH en npm latest.',
    'status.upToDate': 'Esta instalación de DSH está al día con npm latest.',
    'status.checking': 'Comprobando npm latest…',
    'status.error': 'No se pudo comprobar npm latest.',
    'status.unknown': 'La versión instalada de DSH no está disponible, por lo que no se puede determinar el estado de actualización.',
    'error.network': 'Error de red al contactar con el registro de npm.',
    'error.timeout': 'El registro de npm no respondió a tiempo.',
    'error.http': 'El registro de npm devolvió HTTP {status}.',
    'error.invalid': 'El registro de npm devolvió una respuesta inesperada.',
    'settings.title': 'Actualizaciones de DSH',
    'settings.description': 'Comprueba npm latest en busca de una versión más reciente de DSH. Este plugin nunca descarga, actualiza automáticamente ni reinicia DSH.',
    'settings.current': 'Versión actual',
    'settings.latest': 'Última versión',
    'settings.checked': 'Última comprobación',
    'settings.checkNow': 'Comprobar ahora',
    'settings.checking': 'Comprobando…',
    'settings.npm': 'Ver en npm',
    'settings.npmAria': 'Abrir el paquete @deepseek-ai/dsh en npm en una nueva pestaña',
  }

  const fr = {
    'action.aria': '{status}. Version actuelle {current}, dernière {latest}. Ouvrir les détails de mise à jour.',
    'action.label': 'État de la mise à jour',
    'action.updateAvailable': 'Mise à jour disponible',
    'action.upToDate': 'À jour',
    'action.checking': 'Vérification…',
    'action.error': 'Échec de la vérification',
    'action.unknown': 'État indisponible',
    'dialog.title': 'État de mise à jour de DSH',
    'dialog.close': 'Fermer',
    'dialog.current': 'Version actuelle',
    'dialog.latest': 'Dernière version',
    'dialog.checked': 'Dernière vérification',
    'dialog.never': 'Jamais',
    'dialog.unknown': 'Inconnue',
    'dialog.guidanceTitle': 'Mise à jour manuelle',
    'dialog.guidance': 'Mettez DSH à jour manuellement avec npm, puis redémarrez DSH vous-même. Ce plugin ne télécharge, n’installe et ne redémarre rien.',
    'dialog.commandIntro': 'Si DSH a été installé globalement avec npm, exécutez :',
    'dialog.command': 'npm install -g @deepseek-ai/dsh@latest',
    'dialog.npmLink': 'Ouvrir @deepseek-ai/dsh sur npm',
    'dialog.npmLinkAria': 'Ouvrir le paquet @deepseek-ai/dsh sur npm dans un nouvel onglet',
    'dialog.stale': 'La dernière vérification réussie date de plus de 24 heures.',
    'dialog.checkNow': 'Vérifier maintenant',
    'dialog.checking': 'Vérification…',
    'dialog.partialError': 'La dernière vérification a échoué ; le dernier résultat réussi est affiché.',
    'status.updateAvailable': 'Une version plus récente de DSH est disponible sur npm latest.',
    'status.upToDate': 'Cette installation de DSH correspond à npm latest.',
    'status.checking': 'Vérification de npm latest…',
    'status.error': 'Impossible de vérifier npm latest.',
    'status.unknown': 'La version installée de DSH est indisponible, impossible de déterminer l’état de mise à jour.',
    'error.network': 'Erreur réseau lors du contact avec le registre npm.',
    'error.timeout': 'Le registre npm n’a pas répondu à temps.',
    'error.http': 'Le registre npm a renvoyé HTTP {status}.',
    'error.invalid': 'Le registre npm a renvoyé une réponse inattendue.',
    'settings.title': 'Mises à jour de DSH',
    'settings.description': 'Vérifie npm latest pour une version plus récente de DSH. Ce plugin ne télécharge pas, ne met pas à jour automatiquement et ne redémarre pas DSH.',
    'settings.current': 'Version actuelle',
    'settings.latest': 'Dernière version',
    'settings.checked': 'Dernière vérification',
    'settings.checkNow': 'Vérifier maintenant',
    'settings.checking': 'Vérification…',
    'settings.npm': 'Voir sur npm',
    'settings.npmAria': 'Ouvrir le paquet @deepseek-ai/dsh sur npm dans un nouvel onglet',
  }

  const de = {
    'action.aria': '{status}. Aktuelle Version {current}, neueste {latest}. Updatedetails öffnen.',
    'action.label': 'Update-Status',
    'action.updateAvailable': 'Update verfügbar',
    'action.upToDate': 'Aktuell',
    'action.checking': 'Prüfe…',
    'action.error': 'Update-Prüfung fehlgeschlagen',
    'action.unknown': 'Status nicht verfügbar',
    'dialog.title': 'DSH-Update-Status',
    'dialog.close': 'Schließen',
    'dialog.current': 'Aktuelle Version',
    'dialog.latest': 'Neueste Version',
    'dialog.checked': 'Zuletzt geprüft',
    'dialog.never': 'Nie',
    'dialog.unknown': 'Unbekannt',
    'dialog.guidanceTitle': 'Manuelles Update',
    'dialog.guidance': 'Aktualisieren Sie DSH manuell mit npm und starten Sie DSH danach selbst neu. Dieses Plugin lädt nichts herunter, installiert nichts und startet nichts neu.',
    'dialog.commandIntro': 'Wenn DSH global mit npm installiert wurde, führen Sie aus:',
    'dialog.command': 'npm install -g @deepseek-ai/dsh@latest',
    'dialog.npmLink': '@deepseek-ai/dsh auf npm öffnen',
    'dialog.npmLinkAria': 'Das Paket @deepseek-ai/dsh auf npm in einem neuen Tab öffnen',
    'dialog.stale': 'Die letzte erfolgreiche Prüfung ist mehr als 24 Stunden her.',
    'dialog.checkNow': 'Jetzt prüfen',
    'dialog.checking': 'Prüfe…',
    'dialog.partialError': 'Die letzte Prüfung ist fehlgeschlagen; das letzte erfolgreiche Ergebnis wird angezeigt.',
    'status.updateAvailable': 'Auf npm latest ist eine neuere DSH-Version verfügbar.',
    'status.upToDate': 'Diese DSH-Installation entspricht npm latest.',
    'status.checking': 'npm latest wird geprüft…',
    'status.error': 'npm latest konnte nicht geprüft werden.',
    'status.unknown': 'Die installierte DSH-Version ist nicht verfügbar, daher kann der Update-Status nicht bestimmt werden.',
    'error.network': 'Netzwerkfehler beim Kontaktieren der npm-Registry.',
    'error.timeout': 'Die npm-Registry hat nicht rechtzeitig geantwortet.',
    'error.http': 'Die npm-Registry hat HTTP {status} zurückgegeben.',
    'error.invalid': 'Die npm-Registry hat eine unerwartete Antwort zurückgegeben.',
    'settings.title': 'DSH-Updates',
    'settings.description': 'Prüft npm latest auf eine neuere DSH-Version. Dieses Plugin lädt nichts herunter, aktualisiert nicht automatisch und startet DSH nicht neu.',
    'settings.current': 'Aktuelle Version',
    'settings.latest': 'Neueste Version',
    'settings.checked': 'Zuletzt geprüft',
    'settings.checkNow': 'Jetzt prüfen',
    'settings.checking': 'Prüfe…',
    'settings.npm': 'Auf npm ansehen',
    'settings.npmAria': 'Das Paket @deepseek-ai/dsh auf npm in einem neuen Tab öffnen',
  }

  const ru = {
    'action.aria': '{status}. Текущая версия {current}, последняя {latest}. Открыть подробности обновления.',
    'action.label': 'Статус обновления',
    'action.updateAvailable': 'Доступно обновление',
    'action.upToDate': 'Обновлений нет',
    'action.checking': 'Проверка…',
    'action.error': 'Ошибка проверки',
    'action.unknown': 'Статус недоступен',
    'dialog.title': 'Статус обновлений DSH',
    'dialog.close': 'Закрыть',
    'dialog.current': 'Текущая версия',
    'dialog.latest': 'Последняя версия',
    'dialog.checked': 'Последняя проверка',
    'dialog.never': 'Никогда',
    'dialog.unknown': 'Неизвестно',
    'dialog.guidanceTitle': 'Ручное обновление',
    'dialog.guidance': 'Обновите DSH вручную через npm, затем самостоятельно перезапустите его. Этот плагин ничего не скачивает, не устанавливает и не перезапускает.',
    'dialog.commandIntro': 'Если DSH установлен глобально через npm, выполните:',
    'dialog.command': 'npm install -g @deepseek-ai/dsh@latest',
    'dialog.npmLink': 'Открыть @deepseek-ai/dsh на npm',
    'dialog.npmLinkAria': 'Открыть пакет @deepseek-ai/dsh на npm в новой вкладке',
    'dialog.stale': 'Последняя успешная проверка была более 24 часов назад.',
    'dialog.checkNow': 'Проверить сейчас',
    'dialog.checking': 'Проверка…',
    'dialog.partialError': 'Последняя проверка не удалась; показан результат предыдущей успешной проверки.',
    'status.updateAvailable': 'В npm latest доступна более новая версия DSH.',
    'status.upToDate': 'Установленная версия DSH соответствует npm latest.',
    'status.checking': 'Проверка npm latest…',
    'status.error': 'Не удалось проверить npm latest.',
    'status.unknown': 'Версия установленного DSH недоступна, поэтому статус обновления определить нельзя.',
    'error.network': 'Сетевая ошибка при обращении к npm registry.',
    'error.timeout': 'npm registry не ответил вовремя.',
    'error.http': 'npm registry вернул HTTP {status}.',
    'error.invalid': 'npm registry вернул неожиданный ответ.',
    'settings.title': 'Обновления DSH',
    'settings.description': 'Проверяет npm latest на наличие более новой версии DSH. Этот плагин никогда не скачивает обновления, не обновляет и не перезапускает DSH.',
    'settings.current': 'Текущая версия',
    'settings.latest': 'Последняя версия',
    'settings.checked': 'Последняя проверка',
    'settings.checkNow': 'Проверить сейчас',
    'settings.checking': 'Проверка…',
    'settings.npm': 'Открыть на npm',
    'settings.npmAria': 'Открыть пакет @deepseek-ai/dsh на npm в новой вкладке',
  }

  const pt = {
    'action.aria': '{status}. Versão atual {current}, mais recente {latest}. Abrir detalhes da atualização.',
    'action.label': 'Status da atualização',
    'action.updateAvailable': 'Atualização disponível',
    'action.upToDate': 'Atualizado',
    'action.checking': 'Verificando…',
    'action.error': 'Falha na verificação de atualização',
    'action.unknown': 'Status indisponível',
    'dialog.title': 'Status de atualização do DSH',
    'dialog.close': 'Fechar',
    'dialog.current': 'Versão atual',
    'dialog.latest': 'Versão mais recente',
    'dialog.checked': 'Última verificação',
    'dialog.never': 'Nunca',
    'dialog.unknown': 'Desconhecida',
    'dialog.guidanceTitle': 'Atualização manual',
    'dialog.guidance': 'Atualize manualmente com npm e reinicie o DSH você mesmo. Este plugin nunca baixa, instala ou reinicia nada.',
    'dialog.commandIntro': 'Se o DSH foi instalado globalmente com npm, execute:',
    'dialog.command': 'npm install -g @deepseek-ai/dsh@latest',
    'dialog.npmLink': 'Abrir @deepseek-ai/dsh no npm',
    'dialog.npmLinkAria': 'Abrir o pacote @deepseek-ai/dsh no npm em uma nova aba',
    'dialog.stale': 'A última verificação bem-sucedida foi há mais de 24 horas.',
    'dialog.checkNow': 'Verificar agora',
    'dialog.checking': 'Verificando…',
    'dialog.partialError': 'A última verificação falhou; exibindo o último resultado bem-sucedido.',
    'status.updateAvailable': 'Uma versão mais recente do DSH está disponível no npm latest.',
    'status.upToDate': 'Esta instalação do DSH está atualizada em relação ao npm latest.',
    'status.checking': 'Verificando npm latest…',
    'status.error': 'Não foi possível verificar o npm latest.',
    'status.unknown': 'A versão instalada do DSH está indisponível, portanto o status de atualização não pode ser determinado.',
    'error.network': 'Erro de rede ao contatar o registro npm.',
    'error.timeout': 'O registro npm não respondeu a tempo.',
    'error.http': 'O registro npm retornou HTTP {status}.',
    'error.invalid': 'O registro npm retornou uma resposta inesperada.',
    'settings.title': 'Atualizações do DSH',
    'settings.description': 'Verifica o npm latest em busca de uma versão mais recente do DSH. Este plugin nunca baixa, atualiza automaticamente nem reinicia o DSH.',
    'settings.current': 'Versão atual',
    'settings.latest': 'Versão mais recente',
    'settings.checked': 'Última verificação',
    'settings.checkNow': 'Verificar agora',
    'settings.checking': 'Verificando…',
    'settings.npm': 'Ver no npm',
    'settings.npmAria': 'Abrir o pacote @deepseek-ai/dsh no npm em uma nova aba',
  }

  const STYLES = `
.dui-sidebar-action{width:100%;min-width:0}
.dui-sidebar-button{display:flex;align-items:center;gap:var(--dsh-sidebar-label-gap,6px);width:100%;height:42px;box-sizing:border-box;margin:0;padding:0 calc(var(--dsh-sidebar-row-padding,12px) - var(--dsh-sidebar-paint-inset,3px));border:0;border-inline:var(--dsh-sidebar-paint-inset,3px) solid transparent;border-radius:var(--dsw-radius-md,8px);background:transparent;background-clip:padding-box;color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:22px;text-align:left;cursor:pointer;overflow:hidden}
.dui-sidebar-button.dui-rail{width:36px;height:36px;justify-content:center;gap:0;padding:0;border-inline:0;border-radius:var(--dsw-radius-md,8px);background-clip:border-box}
@media (hover:hover){.dui-sidebar-button:hover{background-color:var(--dsw-alias-interactive-bg-hover,color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent))}}
.dui-sidebar-button:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:-2px}
.dui-sidebar-label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dui-icon{position:relative;display:inline-flex;flex:none;align-items:center;justify-content:center}
.dui-dot{position:absolute;top:-2px;right:-3px;width:7px;height:7px;box-sizing:content-box;border:2px solid var(--dsw-specific-sidebar-fill);border-radius:50%}
.dui-dot--available{background:var(--dsw-alias-brand-primary)}
.dui-dot--current{background:var(--dsw-alias-state-success-primary)}
.dui-dot--error{background:var(--dsw-alias-state-error-primary)}
.dui-dot--checking{background:var(--dsw-alias-state-idle-primary);animation:dui-pulse 1.2s ease-in-out infinite}
.dui-dot--unknown{background:var(--dsw-alias-state-warn-primary)}
.dui-inline-dot{display:inline-block;width:7px;height:7px;margin-right:6px;border-radius:50%;vertical-align:middle}
.dui-tooltip{position:fixed;z-index:1100;max-width:320px;padding:6px 8px;border-radius:var(--dsw-radius-sm,8px);background:var(--dsw-alias-hovercard-bg);color:var(--dsw-alias-hovercard-label-primary);box-shadow:var(--dsw-elevation-prominent);font-size:12px;line-height:18px;pointer-events:none;transform:translateY(-50%)}
@keyframes dui-pulse{0%,100%{opacity:.35}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){.dui-dot--checking{animation:none}}
.dui-settings-row{display:flex;flex-direction:column;gap:12px;padding:16px 0;color:var(--dsw-alias-label-primary);font-size:14px;line-height:22px}
.dui-settings-header{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap}
.dui-settings-copy{min-width:0;flex:1 1 280px}
.dui-settings-title{font-size:14px;line-height:20px;font-weight:500}
.dui-settings-description{margin-top:4px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
.dui-settings-status{margin-top:6px;color:var(--dsw-alias-label-primary);font-size:12px;line-height:18px;font-weight:500}
.dui-settings-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
@media (max-width:520px){.dui-settings-grid{grid-template-columns:1fr}}
.dui-stat{min-width:0;padding:10px 12px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}
.dui-stat-label{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
.dui-stat-value{margin-top:2px;overflow-wrap:anywhere;font-family:var(--ds-font-family-code);font-size:13px;line-height:20px}
.dui-settings-error{padding:10px 12px;border:0.5px solid var(--dsw-alias-state-error-primary);border-radius:8px;color:var(--dsw-alias-label-primary);font-size:12px;line-height:18px}
.dui-muted{margin:4px 0 0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
.dui-settings-links{display:flex;flex-wrap:wrap;gap:12px;align-items:center}
.dui-link{color:var(--dsw-alias-label-primary);font-size:12px;line-height:18px;text-decoration:underline;text-decoration-color:var(--dsw-alias-link);text-underline-offset:2px}
.dui-link:focus-visible,.dui-button:focus-visible,.dui-icon-button:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
.dui-button{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:32px;margin:0;padding:6px 12px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;text-decoration:none;cursor:pointer}
.dui-button--accent{border-color:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-label-primary)}
@media (hover:hover){.dui-button:hover{background-color:var(--dsw-alias-interactive-bg-hover,color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent))}}
.dui-button:disabled{opacity:.55;cursor:default}
.dui-overlay{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:max(24px,var(--dsh-frame-overlay-top,24px)) 24px;background:var(--dsw-alias-bg-mask-1);backdrop-filter:var(--dsw-mask-blur)}
.dui-dialog{width:min(520px,calc(100vw - 32px));max-height:calc(100vh - 48px);overflow:auto;box-sizing:border-box;padding:20px;border:0;border-radius:var(--dsw-radius-panel,20px);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);box-shadow:var(--dsw-elevation-prominent);font-size:14px;line-height:20px}
.dui-dialog:focus{outline:none}
.dui-dialog-header{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:8px}
.dui-dialog-title{margin:0;font-size:16px;line-height:24px;font-weight:600}
.dui-icon-button{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
@media (hover:hover){.dui-icon-button:hover{background-color:var(--dsw-alias-interactive-bg-hover,color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent));color:var(--dsw-alias-label-primary)}}
.dui-dialog-status{margin:0}
.dui-dialog-status-line{color:var(--dsw-alias-label-primary);font-weight:500}
.dui-versions{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 16px;margin:16px 0;padding:12px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}
.dui-version-label{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:20px}
.dui-version-value{min-width:0;overflow-wrap:anywhere;font-family:var(--ds-font-family-code);font-size:13px;line-height:20px;text-align:right}
.dui-dialog-section-title{margin:16px 0 4px;font-size:13px;line-height:20px;font-weight:600}
.dui-command{margin:8px 0;padding:8px 10px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);font-family:var(--ds-font-family-code);font-size:12px;line-height:18px;overflow-wrap:anywhere;user-select:all}
.dui-dialog-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:16px}
`

  class UpdateCheckError extends Error {
    constructor(code, details) {
      super(code)
      this.name = 'UpdateCheckError'
      this.code = code
      if (details && typeof details.status === 'number') this.status = details.status
    }
  }

  const SEMVER_RE = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/

  function parseSemver(value) {
    if (typeof value !== 'string') return null
    const match = SEMVER_RE.exec(value.trim())
    if (match === null) return null
    const prerelease = match[4] === undefined ? [] : match[4].split('.')
    if (prerelease.some((part) => /^\d+$/.test(part) && part.length > 1 && part.startsWith('0'))) return null
    return {
      major: Number(match[1]),
      minor: Number(match[2]),
      patch: Number(match[3]),
      prerelease,
    }
  }

  function compareIdentifiers(left, right) {
    const leftNumeric = /^\d+$/.test(left)
    const rightNumeric = /^\d+$/.test(right)
    if (leftNumeric && rightNumeric) {
      if (left.length !== right.length) return Math.sign(left.length - right.length)
      if (left === right) return 0
      return left < right ? -1 : 1
    }
    if (leftNumeric) return -1
    if (rightNumeric) return 1
    if (left === right) return 0
    return left < right ? -1 : 1
  }

  function compareSemver(left, right) {
    const a = typeof left === 'string' ? parseSemver(left) : left
    const b = typeof right === 'string' ? parseSemver(right) : right
    if (a === null || b === null) return null
    if (a.major !== b.major) return Math.sign(a.major - b.major)
    if (a.minor !== b.minor) return Math.sign(a.minor - b.minor)
    if (a.patch !== b.patch) return Math.sign(a.patch - b.patch)
    if (a.prerelease.length === 0 && b.prerelease.length === 0) return 0
    if (a.prerelease.length === 0) return 1
    if (b.prerelease.length === 0) return -1
    const length = Math.min(a.prerelease.length, b.prerelease.length)
    for (let index = 0; index < length; index += 1) {
      const result = compareIdentifiers(a.prerelease[index], b.prerelease[index])
      if (result !== 0) return result
    }
    return Math.sign(a.prerelease.length - b.prerelease.length)
  }

  function classifyUpdate(currentVersion, latestVersion) {
    if (parseSemver(currentVersion) === null || parseSemver(latestVersion) === null) return 'unknown'
    return compareSemver(latestVersion, currentVersion) > 0 ? 'available' : 'current'
  }

  function readInstalledVersion(target) {
    try {
      const version = target?.__DSH_BOOT__?.release?.version
      return typeof version === 'string' && version.trim() !== '' ? version.trim() : null
    } catch {
      return null
    }
  }

  function readCache(storage) {
    if (storage === null || storage === undefined) return null
    try {
      const raw = storage.getItem(CACHE_KEY)
      if (typeof raw !== 'string') return null
      const parsed = JSON.parse(raw)
      if (parsed === null || typeof parsed !== 'object') return null
      if (typeof parsed.latest !== 'string' || parseSemver(parsed.latest) === null) return null
      if (typeof parsed.checkedAt !== 'number' || !Number.isSafeInteger(parsed.checkedAt)
        || parsed.checkedAt <= 0 || parsed.checkedAt > 8_640_000_000_000_000) return null
      return { latest: parsed.latest, checkedAt: parsed.checkedAt }
    } catch {
      return null
    }
  }

  function writeCache(storage, entry) {
    if (storage === null || storage === undefined) return
    try {
      storage.setItem(CACHE_KEY, JSON.stringify({ latest: entry.latest, checkedAt: entry.checkedAt }))
    } catch {
      // Private browsing and full storage only lose the cache, not the indicator.
    }
  }

  function browserStorage() {
    try {
      return typeof window !== 'undefined' ? window.localStorage : null
    } catch {
      return null
    }
  }

  function normalizeError(error) {
    if (error && typeof error.code === 'string' && ['network', 'timeout', 'http', 'invalid'].includes(error.code)) {
      return error.status === undefined ? { code: error.code } : { code: error.code, status: error.status }
    }
    if (error && error.name === 'AbortError') return { code: 'timeout' }
    return { code: 'network' }
  }

  async function fetchLatestVersion(fetchImpl, options) {
    const {
      signal,
      timeoutMs = REQUEST_TIMEOUT_MS,
      setTimeoutImpl = setTimeout,
      clearTimeoutImpl = clearTimeout,
      onTimeout,
    } = options ?? {}
    if (typeof fetchImpl !== 'function') throw new UpdateCheckError('network')
    let timeoutId
    const timeout = new Promise((_, reject) => {
      timeoutId = setTimeoutImpl(() => {
        if (typeof onTimeout === 'function') onTimeout()
        reject(new UpdateCheckError('timeout'))
      }, timeoutMs)
    })
    const work = (async () => {
      const response = await fetchImpl(REGISTRY_LATEST_URL, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal,
      })
      if (!response || !response.ok) {
        throw new UpdateCheckError('http', { status: response?.status })
      }
      let data
      try {
        data = await response.json()
      } catch (error) {
        if (error && error.name === 'AbortError') throw error
        throw new UpdateCheckError('invalid')
      }
      if (data === null || typeof data !== 'object' || typeof data.version !== 'string' || parseSemver(data.version) === null) {
        throw new UpdateCheckError('invalid')
      }
      return data.version
    })()
    try {
      return await Promise.race([work, timeout])
    } catch (error) {
      if (error instanceof UpdateCheckError) throw error
      if (error && error.name === 'AbortError') throw new UpdateCheckError('timeout')
      throw new UpdateCheckError('network')
    } finally {
      clearTimeoutImpl(timeoutId)
    }
  }

  function deriveIndicatorState(snapshot) {
    if (snapshot.checking) return 'checking'
    if (snapshot.error !== null) return 'error'
    if (snapshot.kind === 'available') return 'available'
    if (snapshot.kind === 'current') return 'current'
    return 'unknown'
  }

  function stateKey(prefix, state) {
    const suffix = state === 'available' ? 'updateAvailable' : state === 'current' ? 'upToDate' : state
    return `${prefix}.${suffix}`
  }

  const SUPPORTED_LOCALES = ['zh', 'en', 'ja', 'es', 'fr', 'de', 'ru', 'pt']

  function resolvePluginLocale(activeLocale) {
    const normalized = typeof activeLocale === 'string' ? activeLocale.trim().toLowerCase() : ''
    const language = normalized.split('-')[0]
    return SUPPORTED_LOCALES.includes(language) ? language : 'en'
  }

  function formatTimestamp(timestamp, locale) {
    if (timestamp === null || timestamp === undefined) return null
    const date = new Date(timestamp)
    if (Number.isNaN(date.getTime())) return String(timestamp)
    try {
      return new Intl.DateTimeFormat(locale || undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
    } catch {
      try {
        return date.toISOString()
      } catch {
        return String(timestamp)
      }
    }
  }

  function createUpdateStore(options) {
    const {
      currentVersion = null,
      fetchImpl = typeof fetch === 'function' ? fetch.bind(globalThis) : null,
      storage = browserStorage(),
      now = () => Date.now(),
      pollIntervalMs = POLL_INTERVAL_MS,
      staleAfterMs = STALE_AFTER_MS,
      requestTimeoutMs = REQUEST_TIMEOUT_MS,
      setIntervalImpl = setInterval,
      clearIntervalImpl = clearInterval,
      setTimeoutImpl = setTimeout,
      clearTimeoutImpl = clearTimeout,
    } = options ?? {}
    const cached = readCache(storage)
    const initialNow = now()
    let snapshot = Object.freeze({
      currentVersion,
      latest: cached === null ? null : cached.latest,
      checkedAt: cached === null ? null : cached.checkedAt,
      kind: cached === null ? 'unknown' : classifyUpdate(currentVersion, cached.latest),
      checking: false,
      error: null,
      stale: cached === null ? false : initialNow - cached.checkedAt > staleAfterMs,
    })
    const listeners = new Set()
    let timer = null
    let inFlight = null
    let controller = null
    let disposed = false

    function publish(next) {
      const merged = { ...snapshot, ...next }
      snapshot = Object.freeze({ ...merged, stale: merged.checkedAt !== null && now() - merged.checkedAt > staleAfterMs })
      for (const listener of listeners) listener()
    }

    function getSnapshot() {
      return snapshot
    }

    function subscribe(listener) {
      if (typeof listener !== 'function') return () => {}
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    }

    function check() {
      if (disposed) return Promise.resolve(snapshot)
      if (inFlight !== null) return inFlight
      publish({ checking: true, error: null })
      controller = typeof AbortController === 'function' ? new AbortController() : null
      const promise = (async () => {
        try {
          const latest = await fetchLatestVersion(fetchImpl, {
            signal: controller?.signal,
            timeoutMs: requestTimeoutMs,
            setTimeoutImpl,
            clearTimeoutImpl,
            onTimeout: () => controller?.abort(),
          })
          if (disposed) return snapshot
          const checkedAt = now()
          writeCache(storage, { latest, checkedAt })
          publish({
            latest,
            checkedAt,
            kind: classifyUpdate(currentVersion, latest),
            checking: false,
            error: null,
          })
        } catch (error) {
          if (disposed) return snapshot
          publish({ checking: false, error: normalizeError(error) })
        } finally {
          controller = null
          inFlight = null
        }
        return snapshot
      })()
      inFlight = promise
      return promise
    }

    function startPolling() {
      if (disposed || timer !== null) return
      void check()
      timer = setIntervalImpl(() => { void check() }, pollIntervalMs)
    }

    function dispose() {
      if (disposed) return
      disposed = true
      if (timer !== null) {
        clearIntervalImpl(timer)
        timer = null
      }
      controller?.abort()
      controller = null
      listeners.clear()
    }

    return { getSnapshot, subscribe, check, startPolling, dispose }
  }

  function createDetailsStore() {
    let snapshot = Object.freeze({ open: false })
    const listeners = new Set()
    return {
      getSnapshot: () => snapshot,
      subscribe: (listener) => {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      },
      setOpen: (next) => {
        if (snapshot.open === next) return
        snapshot = Object.freeze({ open: next })
        for (const listener of listeners) listener()
      },
    }
  }

  function StatusGlyph({ state, size }) {
    const svg = {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.8,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': true,
      focusable: 'false',
    }
    if (state === 'current') {
      return React.createElement('svg', svg,
        React.createElement('path', { d: 'm5 12.5 4.2 4.2L19 7' }))
    }
    if (state === 'error') {
      return React.createElement('svg', svg,
        React.createElement('path', { d: 'M12 3.5 2.8 20h18.4L12 3.5Z' }),
        React.createElement('path', { d: 'M12 9v5' }),
        React.createElement('path', { d: 'M12 17.5h.01' }))
    }
    if (state === 'checking') {
      return React.createElement('svg', svg,
        React.createElement('circle', { cx: 12, cy: 12, r: 8 }),
        React.createElement('path', { d: 'M12 7.5v5l3 1.8' }))
    }
    if (state === 'unknown') {
      return React.createElement('svg', svg,
        React.createElement('circle', { cx: 12, cy: 12, r: 9 }),
        React.createElement('path', { d: 'M9.2 9.2a3 3 0 1 1 4.7 2.5c-1.2.8-1.9 1.4-1.9 2.5' }),
        React.createElement('path', { d: 'M12 17.5h.01' }))
    }
    return React.createElement('svg', svg,
      React.createElement('path', { d: 'M12 4v10' }),
      React.createElement('path', { d: 'm8 8 4-4 4 4' }),
      React.createElement('path', { d: 'M5 13v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4' }))
  }

  function CloseGlyph() {
    return React.createElement('svg', {
      width: 16,
      height: 16,
      viewBox: '0 0 16 16',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.6,
      strokeLinecap: 'round',
      'aria-hidden': true,
      focusable: 'false',
    },
    React.createElement('path', { d: 'm3.5 3.5 9 9m0-9-9 9' }))
  }

  function StatusIcon({ state }) {
    return React.createElement('span', { className: 'dui-icon' },
      React.createElement(StatusGlyph, { state, size: 16 }),
      React.createElement('span', { className: `dui-dot dui-dot--${state}`, 'aria-hidden': true }))
  }

  function SidebarIndicator({ wide, t, useUpdate, useDetails, openDetails }) {
    const snapshot = useUpdate((value) => value)
    const details = useDetails((value) => value)
    const [hovered, setHovered] = React.useState(false)
    const [focused, setFocused] = React.useState(false)
    const [tooltipPosition, setTooltipPosition] = React.useState(null)
    const buttonRef = React.useRef(null)
    const state = deriveIndicatorState(snapshot)
    const status = t(stateKey('action', state))
    const current = snapshot.currentVersion ?? t('dialog.unknown')
    const latest = snapshot.latest ?? t('dialog.unknown')
    const ariaLabel = t('action.aria', { status, current, latest })
    const tooltipVisible = (hovered || focused) && tooltipPosition !== null
    React.useEffect(() => {
      if (!tooltipVisible || typeof document === 'undefined') return undefined
      const onKeyDown = (event) => {
        if (event.key !== 'Escape') return
        setHovered(false)
        setFocused(false)
      }
      document.addEventListener('keydown', onKeyDown)
      return () => document.removeEventListener('keydown', onKeyDown)
    }, [tooltipVisible])
    const updateTooltipPosition = () => {
      const rect = buttonRef.current?.getBoundingClientRect?.()
      if (!rect) return
      const viewportWidth = typeof window !== 'undefined' && Number.isFinite(window.innerWidth) ? window.innerWidth : 1024
      const maxWidth = Math.min(320, Math.max(120, viewportWidth - 24))
      const preferredLeft = rect.right + 8
      const left = Math.max(12, Math.min(preferredLeft, viewportWidth - maxWidth - 12))
      setTooltipPosition({ left, top: rect.top + rect.height / 2, maxWidth })
    }
    const handleMouseEnter = () => {
      setHovered(true)
      updateTooltipPosition()
    }
    const handleFocus = () => {
      setFocused(true)
      updateTooltipPosition()
    }
    const open = () => {
      setHovered(false)
      setFocused(false)
      setTooltipPosition(null)
      openDetails()
    }
    return React.createElement('div', { className: 'dui-sidebar-action' },
      React.createElement('button', {
        ref: buttonRef,
        type: 'button',
        className: wide ? 'dui-sidebar-button' : 'dui-sidebar-button dui-rail',
        'aria-label': ariaLabel,
        'aria-haspopup': 'dialog',
        'aria-expanded': details.open,
        onMouseEnter: handleMouseEnter,
        onMouseLeave: () => setHovered(false),
        onFocus: handleFocus,
        onBlur: () => setFocused(false),
        onClick: open,
      },
      React.createElement(StatusIcon, { state }),
      wide ? React.createElement('span', { className: 'dui-sidebar-label' }, status) : null),
    !tooltipVisible
      ? null
      : React.createElement('div', {
        role: 'tooltip',
        className: 'dui-tooltip',
        style: { left: tooltipPosition.left, top: tooltipPosition.top, maxWidth: tooltipPosition.maxWidth },
      }, ariaLabel))
  }

  function formatCheckedAt(snapshot, t, locale) {
    return snapshot.checkedAt === null ? t('dialog.never') : formatTimestamp(snapshot.checkedAt, locale)
  }

  function checkButtonLabel(t, snapshot) {
    return snapshot.checking ? t('dialog.checking') : t('dialog.checkNow')
  }

  function DetailsDialog({ t, useUpdate, useDetails, checkNow, closeDetails, getLocale }) {
    const snapshot = useUpdate((value) => value)
    const details = useDetails((value) => value)
    const dialogRef = React.useRef(null)
    const titleId = React.useId()
    const locale = getLocale()
    const state = deriveIndicatorState(snapshot)
    const open = details.open

    React.useEffect(() => {
      if (!open) return undefined
      const previous = typeof document !== 'undefined' ? document.activeElement : null
      const dialog = dialogRef.current
      if (dialog !== null) dialog.focus()
      const onKeyDown = (event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          closeDetails()
          return
        }
        if (event.key !== 'Tab' || dialog === null) return
        const focusable = Array.from(dialog.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'))
        if (focusable.length === 0) {
          event.preventDefault()
          dialog.focus()
          return
        }
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
      document.addEventListener('keydown', onKeyDown)
      return () => {
        document.removeEventListener('keydown', onKeyDown)
        if (previous !== null && typeof previous.focus === 'function') previous.focus()
      }
    }, [open, closeDetails])

    if (!open) return null
    const status = t(stateKey('status', state))
    const errorText = snapshot.error === null
      ? null
      : t(`error.${snapshot.error.code}`, { status: snapshot.error.status ?? '' })
    const checkedText = formatCheckedAt(snapshot, t, locale)
    const showPartialError = snapshot.error !== null && snapshot.latest !== null
    return React.createElement('div', {
      className: 'dui-overlay',
      onMouseDown: (event) => { if (event.target === event.currentTarget) closeDetails() },
    },
    React.createElement('div', {
      ref: dialogRef,
      className: 'dui-dialog',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': titleId,
      tabIndex: -1,
    },
    React.createElement('div', { className: 'dui-dialog-header' },
      React.createElement('h2', { id: titleId, className: 'dui-dialog-title' }, t('dialog.title')),
      React.createElement('button', {
        type: 'button',
        className: 'dui-icon-button',
        'aria-label': t('dialog.close'),
        title: t('dialog.close'),
        onClick: closeDetails,
      }, React.createElement(CloseGlyph))),
    React.createElement('div', {
      className: `dui-dialog-status dui-dialog-status--${state}`,
      role: state === 'error' ? 'alert' : 'status',
    },
    React.createElement('p', { className: 'dui-dialog-status-line' },
      React.createElement('span', { className: `dui-inline-dot dui-dot--${state}`, 'aria-hidden': true }),
      status),
    errorText === null ? null : React.createElement('p', { className: 'dui-muted' }, errorText),
    showPartialError ? React.createElement('p', { className: 'dui-muted' }, t('dialog.partialError')) : null,
    snapshot.stale ? React.createElement('p', { className: 'dui-muted' }, t('dialog.stale')) : null),
    React.createElement('div', { className: 'dui-versions' },
      React.createElement('span', { className: 'dui-version-label' }, t('dialog.current')),
      React.createElement('span', { className: 'dui-version-value' }, snapshot.currentVersion ?? t('dialog.unknown')),
      React.createElement('span', { className: 'dui-version-label' }, t('dialog.latest')),
      React.createElement('span', { className: 'dui-version-value' }, snapshot.latest ?? t('dialog.unknown')),
      React.createElement('span', { className: 'dui-version-label' }, t('dialog.checked')),
      React.createElement('span', { className: 'dui-version-value' }, checkedText)),
    React.createElement('h3', { className: 'dui-dialog-section-title' }, t('dialog.guidanceTitle')),
    React.createElement('p', { className: 'dui-muted' }, t('dialog.guidance')),
    React.createElement('p', { className: 'dui-muted' }, t('dialog.commandIntro')),
    React.createElement('code', { className: 'dui-command' }, t('dialog.command')),
    React.createElement('div', { className: 'dui-dialog-actions' },
      React.createElement('button', {
        type: 'button',
        className: 'dui-button dui-button--accent',
        disabled: snapshot.checking,
        onClick: () => { void checkNow() },
      }, checkButtonLabel(t, snapshot)),
      React.createElement('a', {
        className: 'dui-link',
        href: NPM_PACKAGE_URL,
        target: '_blank',
        rel: 'noopener noreferrer',
        'aria-label': t('dialog.npmLinkAria'),
      }, t('dialog.npmLink')))))
  }

  function Stat({ label, value }) {
    return React.createElement('div', { className: 'dui-stat' },
      React.createElement('div', { className: 'dui-stat-label' }, label),
      React.createElement('div', { className: 'dui-stat-value' }, value))
  }

  function SettingsRow({ t, useUpdate, checkNow, getLocale }) {
    const snapshot = useUpdate((value) => value)
    const locale = getLocale()
    const state = deriveIndicatorState(snapshot)
    const status = t(stateKey('action', state))
    const errorText = snapshot.error === null
      ? null
      : t(`error.${snapshot.error.code}`, { status: snapshot.error.status ?? '' })
    const checkedText = formatCheckedAt(snapshot, t, locale)
    return React.createElement('div', { className: 'dui-settings-row' },
      React.createElement('div', { className: 'dui-settings-header' },
        React.createElement('div', { className: 'dui-settings-copy' },
          React.createElement('div', { className: 'dui-settings-title' }, t('settings.title')),
          React.createElement('div', { className: 'dui-settings-description' }, t('settings.description')),
          React.createElement('div', {
            className: `dui-settings-status dui-status--${state}`,
            role: 'status',
          }, React.createElement('span', { className: `dui-inline-dot dui-dot--${state}`, 'aria-hidden': true }), status)),
        React.createElement('button', {
          type: 'button',
          className: 'dui-button dui-button--accent',
          disabled: snapshot.checking,
          onClick: () => { void checkNow() },
        }, snapshot.checking ? t('settings.checking') : t('settings.checkNow'))),
      React.createElement('div', { className: 'dui-settings-grid' },
        React.createElement(Stat, { label: t('settings.current'), value: snapshot.currentVersion ?? t('dialog.unknown') }),
        React.createElement(Stat, { label: t('settings.latest'), value: snapshot.latest ?? t('dialog.unknown') }),
        React.createElement(Stat, { label: t('settings.checked'), value: checkedText })),
      state === 'error'
        ? React.createElement('div', { className: 'dui-settings-error', role: 'alert' },
          React.createElement('div', {}, t('status.error')),
          errorText === null ? null : React.createElement('div', { className: 'dui-muted' }, errorText),
          snapshot.latest !== null ? React.createElement('div', { className: 'dui-muted' }, t('dialog.partialError')) : null,
          snapshot.stale ? React.createElement('div', { className: 'dui-muted' }, t('dialog.stale')) : null)
        : snapshot.stale
          ? React.createElement('div', { className: 'dui-muted' }, t('dialog.stale'))
          : null,
      React.createElement('div', { className: 'dui-settings-links' },
        React.createElement('a', {
          className: 'dui-link',
          href: NPM_PACKAGE_URL,
          target: '_blank',
          rel: 'noopener noreferrer',
          'aria-label': t('settings.npmAria'),
        }, t('settings.npm'))))
  }

  function installStyles() {
    if (typeof document === 'undefined') return () => {}
    const style = document.createElement('style')
    style.dataset.dshUpdateIndicator = ''
    style.textContent = STYLES
    document.head.append(style)
    return () => { style.remove() }
  }

  function apply(ctx) {
    const installedVersion = readInstalledVersion(typeof window !== 'undefined' ? window : undefined)
    const store = createUpdateStore({
      currentVersion: installedVersion,
    })
    const details = createDetailsStore()
    const actions = {
      openDetails: () => details.setOpen(true),
      closeDetails: () => details.setOpen(false),
      checkNow: () => store.check(),
      getLocale: () => resolvePluginLocale(ctx.locale.getSnapshot().active),
    }
    ctx.effect(() => {
      const removeStyles = installStyles()
      store.startPolling()
      return () => {
        store.dispose()
        removeStyles()
      }
    }, 'dsh-update-indicator: polling and styles')
    ctx.effect(() => ctx.locale.register(LOCALE_NS, { zh, en, ja, es, fr, de, ru, pt }), 'dsh-update-indicator: dictionaries')
    ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
      name: 'sidebar.footer.action',
      id: PACKAGE_NAME,
      order: 10,
      locale: LOCALE_NS,
      inject: () => ({ hooks: { update: store, details }, openDetails: actions.openDetails }),
    }, SidebarIndicator))
    const versionOrder = installedVersion === null ? null : compareSemver(installedVersion, '0.3.0-0')
    const generalSlot = versionOrder !== null && versionOrder >= 0
      ? 'settings.general.group.updates.item'
      : 'settings.general.item'
    ctx.slots.inject(generalSlot, () => ctx.slots.register({
      name: generalSlot,
      id: PACKAGE_NAME,
      order: 110,
      locale: LOCALE_NS,
      inject: () => ({ hooks: { update: store }, checkNow: actions.checkNow, getLocale: actions.getLocale }),
    }, SettingsRow))
    ctx.slots.inject('shell.overlay', () => ctx.slots.register({
      name: 'shell.overlay',
      id: `${PACKAGE_NAME}-details`,
      locale: LOCALE_NS,
      inject: () => ({
        hooks: { update: store, details },
        checkNow: actions.checkNow,
        closeDetails: actions.closeDetails,
        getLocale: actions.getLocale,
      }),
    }, DetailsDialog))
  }

  window.__ModuleLoader__.load({
    id: PACKAGE_NAME,
    factory(require) {
      React = require('react')
      return {
        inject: ['slots', 'locale'],
        apply,
        __internals: {
          PACKAGE_NAME,
          LOCALE_NS,
          REGISTRY_LATEST_URL,
          NPM_PACKAGE_URL,
          CACHE_KEY,
          POLL_INTERVAL_MS,
          STALE_AFTER_MS,
          REQUEST_TIMEOUT_MS,
          zh,
          en,
          ja,
          es,
          fr,
          de,
          ru,
          pt,
          SUPPORTED_LOCALES,
          parseSemver,
          compareSemver,
          classifyUpdate,
          readInstalledVersion,
          readCache,
          writeCache,
          fetchLatestVersion,
          createUpdateStore,
          deriveIndicatorState,
          formatTimestamp,
          resolvePluginLocale,
          createDetailsStore,
          SidebarIndicator,
          SettingsRow,
          DetailsDialog,
        },
      }
    },
  })
})()
