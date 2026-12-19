/* PersonalCare (iPhone web app) - languages.
   Every piece of text the app shows is listed here, once in English and
   once in Simplified Chinese. The app picks one with tr('key').
   The chosen language is remembered on this device (default: English).
   Saved data and backups always keep the English tag names, so backups
   still work with the PC app. */
'use strict';

const LANG_KEY = 'pt_lang';
const LANGS = { en: 'English', zh: '简体中文' };
let LANG = 'en';
try { const v = localStorage.getItem(LANG_KEY); if (v && LANGS[v]) LANG = v; } catch (e) { /* keep English */ }

function setLang(l) {
  LANG = LANGS[l] ? l : 'en';
  try { localStorage.setItem(LANG_KEY, LANG); } catch (e) { /* not saved: still switches for now */ }
  applyLangToPage();
}
function applyLangToPage() { document.documentElement.lang = LANG === 'zh' ? 'zh-CN' : 'en'; }

const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;   // English plurals: 1 day, 2 days

// ---------------------------------------------------------------- English
const EN = {
  // tabs
  tab_home: 'Today', tab_history: 'History', tab_more: 'More',
  // common
  ok: 'OK', cancel: 'Cancel', save: 'Save', delete: 'Delete', remove: 'Remove', replace: 'Replace',
  import: 'Import', later: 'Later',
  // today screen
  greeting: '💕Hey Love~ 💖',
  firstBanner: 'Add your first period, or import your history in More.',
  cardNext: '🟠 Next Period (Predicted)',
  why: 'Why?',
  needsPeriods: 'needs a few periods',
  onPeriod: 'On period',
  dayOfPeriod: 'day {n} of your period',
  anyDay: 'Any day now',
  laterThanUsual: (v) => `${pl(v.n, 'day')} later than usual`,
  today: 'today', tomorrow: 'tomorrow', inDays: 'in {n} days',
  longerAll: 'longer than almost all past cycles',
  likely: 'likely {range}',
  cardCurrent: '🟢 Current Cycle',
  dayN: 'Day {n}',
  startedOn: 'started {date}',
  logFirst: 'log your first period',
  cardCycle: '🕖 Typical Cycle',
  nDays: '{n} days',
  median12: 'median of last 12',
  cardPeriod: '🩸 Typical Period',
  cardPms: '🌙 PMS Usually Starts',
  approxDays: '~{n} days',
  pmsSubFull: 'before period · from {n} cycles',
  pmsSubLearning: 'before period · learning ({n} of {total} cycles)',
  pmsSubLog: 'log PMS days to learn ({n} of {total} cycles)',
  btnStarted: '😑 Period Started Today',
  btnEnded: '😄 Period Ended Today',
  btnPms: '😠 PMS Today',
  btnAddPast: '➕ Add Past Period',
  howWorked: 'How this date was worked out',
  pmsPart: '🌙 means PMS is part of this prediction.',
  calendarExplain: 'The calendar shows your next 6 predicted periods. "Predicted (PMS)" uses your PMS day; ' +
    '"Predicted (cycle)" adds your typical cycle each time. Later ones are fainter because they are less ' +
    'certain: one long cycle moves all the periods after it.',
  basisTypical: 'Typical cycle of {n} days (median of your last {count}).',
  basisLonger: 'This cycle is already longer than usual. In {count} past cycles that ' +
    'went past day {d}, the period came around day {d2}.',
  basisLongest: 'This cycle is longer than almost all of your past cycles.',
  basisPmsOld: ' PMS started {date}, {n} days ago, which is longer than your usual ' +
    'PMS-to-period gap, so it isn\'t used for this prediction.',
  basisPmsFull: 'PMS started {date}. In your last {count} logged cycles, ' +
    'the period came about {n} days after PMS started.',
  basisPmsLearn: ' PMS started {date}; your period usually follows about {n} days later ' +
    '(learning: {count} of {total} cycles logged, so PMS counts {pct}% toward this prediction).',
  toastStarted: '😑 Period started today',
  toastEnded: '😄 Period ended today',
  toastAdded: 'Period added',
  // calendar
  todayBtn: 'Today', prevMonth: 'Previous month', nextMonth: 'Next month',
  legPeriod: 'Period', legPms: 'PMS', legPredCycle: 'Predicted (cycle)', legPredPms: 'Predicted (PMS)',
  legNote: '• has tags · fainter = further ahead · tap a day to log it',
  // day editor
  segGood: '🌿 Good Day', segPms: '🌙 PMS', segPeriod: '🩸 Period',
  group_good: '🌿 Good Day / Other', group_pms: '🌙 PMS', group_period: '🩸 Period',
  goodNote: '  (any day: log other conditions)',
  hintGood: 'A normal day. You can still log other conditions below.',
  hintPms: 'Marked as a PMS day (yellow on the calendar).',
  hintPeriod: 'Marked as a period day. Days next to an existing period join it.',
  customTagBtn: '➕ Custom Tag',
  periodDay: 'Period day',
  periodDayMsg: 'Today is logged as a period day.',
  cantChangeDay: 'Can\'t change this day',
  errMiddle: 'This day is in the middle of a period. To change the period\'s dates, use Edit in History.',
  newTagFor: 'New tag for {group}',
  name: 'Name', egBackPain: 'e.g. Back Pain', pickEmoji: 'Pick an emoji', ownEmoji: 'or type any emoji',
  preview: 'Preview', tagNamePh: 'Tag Name', addTag: 'Add Tag',
  nameNeeded: 'Name needed', nameNeededMsg: 'Please type a name for the tag.',
  tagExists: 'Tag exists', tagExistsMsg: 'A tag called "{name}" already exists.',
  removeTag: 'Remove tag?',
  removeTagMsg: 'Remove "{name}" from the tag list?\nDays already logged with it keep it.',
  // adding and editing periods
  addPastTitle: 'Add a Past Period', editTitle: 'Edit Period',
  startDate: 'Start date', endDate: 'End date', stillGoing: 'Still going (no end date yet)',
  pickDates: 'Please pick the dates.',
  cantAdd: 'Can\'t add this period', cantSaveDates: 'Can\'t save these dates',
  errEndBefore: 'The end date is before the start date.',
  errOnlyRecent: 'Only the most recent period can be "still going".',
  errOverlap: 'Those dates overlap another period in your history.',
  alreadyStarted: 'Already started',
  alreadyStartedMsg: 'Your period is already logged as started on {date}.',
  alreadyLogged: 'Already logged', alreadyLoggedMsg: 'Today is already a period day.',
  noPeriod: 'No period in progress',
  noPeriodMsg: 'To change past dates, tap the period in History and choose Edit.',
  deleteTitle: 'Delete period?',
  deleteMsg: 'Delete the period that started {date}?\nTags logged on days stay.',
  // history
  historyTitle: '📖 History',
  periodsSince: (v) => `${pl(v.n, 'period')} since ${v.year}`,
  noPeriods: 'No periods yet',
  addBtn: '➕ Add',
  periodDaysLeg: 'Period days',
  historyLegend: 'Grey bar = cycle length · tap a period to edit',
  todayEnd: 'Today', now: 'now',
  periodFrom: 'Period from {date}',
  editDates: '✏️ Edit dates', deleteBtn: '🗑️ Delete',
  // more
  moreTitle: '⚙️ More',
  backupData: 'Backup & data',
  backUpNow: 'Back up now', saveToFiles: 'save the file to Files',
  restore: 'Restore from backup', restoreSub: 'Replace everything with a backup file',
  importHist: 'Import period history', importSub: 'Excel, CSV or a PC backup',
  privacy: 'Privacy',
  appLock: 'App lock', lockOnSub: 'On · 4-digit passcode', lockOffSub: 'Off · optional passcode',
  whereData: 'Where is my data?', whereSub: 'Only on this iPhone',
  whereMsg: 'Everything you log is saved only inside this app on this iPhone.\n\n' +
    'The app makes no internet connections: a security rule in the app blocks them. The website you ' +
    'installed it from only gave you the app itself; it never sees your data.\n\n' +
    'Deleting the app from the Home Screen deletes its data, so keep a backup in Files (iCloud Drive is a good place).',
  app: 'App',
  howPred: 'How predictions work', howPredSub: 'Calendar, late cycles and PMS',
  howPredMsg: '1. Normal cycle: start of your last period + your typical cycle (median of the last 12). ' +
    'The likely range comes from how much your last 24 cycles varied.\n\n' +
    '2. Later than usual: the app looks only at your past cycles that lasted at least this long.\n\n' +
    '3. PMS started: the app learns how many days after PMS your period usually comes, and moves the ' +
    'prediction towards that. It blends PMS with the calendar until {total} cycles are logged, then it ' +
    'is fully PMS-based. Log the FIRST day you notice PMS each cycle.\n\nTap "Why?" on the Next Period card ' +
    'to see how today\'s date was worked out. Predictions are estimates, not medical advice.',
  checkUpdate: 'Check for update', updateReady: 'Update ready (version {v})',
  versionInUse: 'Version in use: {v} · only updates when you tap',
  privateOffline: 'Private and offline. Nothing is sent over the internet.',
  language: '🌐 Language',
  // backup, restore, import
  neverBackedUp: 'Never backed up',
  lastBackupToday: 'Last backup: today', lastBackupYesterday: 'Last backup: yesterday',
  lastBackupDays: 'Last backup: {n} days ago',
  backupSaved: '💾 Backup saved', backupDownloaded: '💾 Backup downloaded', backupNotSaved: 'Backup not saved',
  periodLogged: '🌸 Period logged',
  reminderMsg: 'Good time for a backup.\n{last}.\n\nTap "Back up now", then choose "Save to Files" ' +
    '(for example iCloud Drive › PersonalCare).',
  cantRestore: 'Can\'t restore this file',
  notBackupLooks: 'This doesn\'t look like a PersonalCare backup file.',
  notBackup: 'This is not a PersonalCare backup file.',
  replaceAll: 'Replace everything?',
  replaceAllMsg: (v) => `Replace everything in the app with this backup?\n(${pl(v.n, 'period')}, ` +
    `${pl(v.m, 'logged day')})\n\nTip: back up your current data first if you're not sure.`,
  restoredToast: '♻️ Backup restored',
  couldNotRead: 'Could not read that file',
  foundMsg: (v) => `Found ${pl(v.n, 'period')}, from ${v.d1} to ${v.d2}.`,
  addSkip: 'Add: adds {n} new period(s), skips {m} that overlap ones you already have.',
  addOnly: 'Add: adds {n} new period(s).',
  replaceExplain: 'Replace: your current periods are swapped for these (day tags are kept).',
  importTitle: 'Import period history',
  addToHistory: 'Add to my history', replaceHistory: 'Replace my history',
  nothingToAdd: 'Nothing to add', nothingToAddMsg: 'Every period in the file is already in your history.',
  imported: 'Imported', importedMsg: (v) => `Imported ${pl(v.n, 'period')}.`,
  noEndNote: '{n} period(s) had no end date or length, so they are saved as 1 day. ' +
    'You can fix them with Edit in History.',
  notXlsx: 'This file is not a valid Excel (.xlsx) file.',
  noExcel: 'This iPhone can\'t open Excel files. Save the sheet as CSV and import that instead.',
  appleHealth: 'Apple Health exports are too large to read on the phone. Import the export.zip ' +
    'in the PC app, then make a backup there and restore it here.',
  noPeriodsFound: 'No periods were found in this file.\n\nFor Excel or CSV, use a column called ' +
    '"Start" (period start dates) and a column called "End" (end dates) or "Days" ' +
    '(how many days it lasted).',
  badDate: 'Bad date: {text}',
  // app lock
  enterPasscode: 'Enter passcode', wrongPasscode: 'Wrong passcode', forgot: 'Forgot?',
  forgotTitle: 'Forgot your passcode?',
  forgotMsg: 'The passcode can\'t be recovered. You can reset the app: this ERASES all data on this phone ' +
    'and removes the passcode. Afterwards, restore your latest backup from Files.',
  eraseReset: 'Erase and reset',
  areYouSure: 'Are you sure?', areYouSureMsg: 'All periods and logged days on this phone will be deleted.',
  yesErase: 'Yes, erase everything',
  pin4: '4 digits', pinAgain: 'Same 4 digits again', setPasscode: 'Set passcode',
  pinExact: 'Please use exactly 4 digits.', pinDiff: 'The two passcodes are different.',
  notAvailable: 'Not available here',
  notAvailableMsg: 'The app lock needs the app to be opened from its https:// address (as installed on your iPhone).',
  lockTurnOn: 'Turn on app lock',
  lockTurnOnMsg: 'The app will ask for this passcode when you open it, and after 1 minute in the background.\n\n' +
    'This keeps casual eyes out. It does not encrypt your data. If you forget it, the only way back in is to ' +
    'erase the app\'s data and restore a backup.',
  lockOnToast: '🔒 App lock on',
  lockIsOn: 'App lock is on', lockIsOnMsg: 'Change or turn off the passcode?',
  changePin: 'Change passcode', turnOff: 'Turn off', lockOffToast: '🔓 App lock off',
  newPin: 'New passcode', newPinMsg: 'Choose a new 4-digit passcode.', pinChanged: '🔒 Passcode changed',
  // updates and errors
  updates: 'Updates', updatesMsg: 'Updates work once the app is installed from its https:// address.',
  offline: 'You\'re offline', offlineMsg: 'Connect to the internet to check for an update.',
  checking: 'Checking…',
  couldNotCheck: 'Could not check', couldNotCheckMsg: 'The update check didn\'t work. Try again later.',
  upToDate: 'Up to date', upToDateMsg: 'You have the latest version ({v}).',
  updateAvail: 'Update available',
  updateAvailMsg: 'Version {v} is ready. Update now?\nYour data is not touched by updates.',
  updateNow: 'Update now',
  couldNotSave: 'Could not save', couldNotSaveMsg: 'Your iPhone did not let the app save this change.',
  couldNotReadData: 'Could not read your data',
  couldNotReadDataMsg: 'Your saved data could not be read. Restore a backup in More.',
};

// ---------------------------------------------------------------- 简体中文
const ZH = {
  tab_home: '今天', tab_history: '历史记录', tab_more: '更多',
  ok: '好', cancel: '取消', save: '保存', delete: '删除', remove: '删除', replace: '替换',
  import: '导入', later: '稍后',
  greeting: '💕亲亲~ 💖',
  firstBanner: '添加第一次经期，或在“更多”中导入历史记录。',
  cardNext: '🟠 下次经期（预测）',
  why: '如何预测？',
  needsPeriods: '需要更多经期记录',
  onPeriod: '经期中',
  dayOfPeriod: '经期第 {n} 天',
  anyDay: '随时可能来',
  laterThanUsual: '比平时晚 {n} 天',
  today: '今天', tomorrow: '明天', inDays: '{n} 天后',
  longerAll: '比以往几乎所有周期都长',
  likely: '可能在 {range}',
  cardCurrent: '🟢 本次周期',
  dayN: '第 {n} 天',
  startedOn: '{date} 开始',
  logFirst: '记录你的第一次经期',
  cardCycle: '🕖 平均周期',
  nDays: '{n} 天',
  median12: '最近 12 次的中位数',
  cardPeriod: '🩸 平均经期',
  cardPms: '🌙 PMS通常开始于',
  approxDays: '约 {n} 天',
  pmsSubFull: '经期前 · 基于 {n} 个周期',
  pmsSubLearning: '经期前 · 学习中（{n}/{total} 个周期）',
  pmsSubLog: '记录PMS来学习（{n}/{total} 个周期）',
  btnStarted: '😑 今天月经来了',
  btnEnded: '😄 今天月经走啦',
  btnPms: '😠 今天PMS',
  btnAddPast: '➕ 补记过去的经期',
  howWorked: '这个日期是怎么算出来的',
  pmsPart: '🌙 表示这次预测用到了PMS记录。',
  calendarExplain: '日历显示接下来 6 次预测的经期。“预测（PMS）”根据你的PMS日子推算；“预测（周期）”每次加上你的平均周期。' +
    '越往后颜色越淡，因为越不确定：一次较长的周期会让之后所有经期都往后推。',
  basisTypical: '平均周期为 {n} 天（最近 {count} 次的中位数）。',
  basisLonger: '本次周期已经比平时长。在过去 {count} 个超过第 {d} 天的周期里，经期大约在第 {d2} 天来。',
  basisLongest: '本次周期比你以往几乎所有周期都长。',
  basisPmsOld: 'PMS从 {date} 开始，已经 {n} 天，比你平时PMS到经期的间隔更长，所以这次预测不使用它。',
  basisPmsFull: 'PMS从 {date} 开始。在你最近记录的 {count} 个周期里，经期大约在PMS开始后 {n} 天到来。',
  basisPmsLearn: 'PMS从 {date} 开始；你的经期通常在约 {n} 天后到来（学习中：已记录 {count}/{total} 个周期，所以PMS占这次预测的 {pct}%）。',
  toastStarted: '😑 今天月经来了',
  toastEnded: '😄 今天月经走啦',
  toastAdded: '已添加经期',
  todayBtn: '今天', prevMonth: '上个月', nextMonth: '下个月',
  legPeriod: '经期', legPms: 'PMS', legPredCycle: '预测（周期）', legPredPms: '预测（PMS）',
  legNote: '• 有标签 · 越淡 = 越远 · 点按某天来记录',
  segGood: '🌿 美好的一天', segPms: '🌙 PMS', segPeriod: '🩸 月经',
  group_good: '🌿 美好的一天 / 其他', group_pms: '🌙 PMS', group_period: '🩸 月经',
  goodNote: '（任何一天都可记录其他状况）',
  hintGood: '普通的一天。你仍然可以在下面记录其他状况。',
  hintPms: '已标记为PMS（日历上显示为黄色）。',
  hintPeriod: '已标记为经期。紧挨着已有经期的日子会并入那次经期。',
  customTagBtn: '➕ 自定义标签',
  periodDay: '经期日',
  periodDayMsg: '今天已记录为经期。',
  cantChangeDay: '无法修改这一天',
  errMiddle: '这一天在一次经期的中间。要修改经期日期，请在“历史记录”中使用“编辑”。',
  newTagFor: '为 {group} 添加新标签',
  name: '名称', egBackPain: '例如：腰背酸痛', pickEmoji: '选择一个表情', ownEmoji: '或输入任意表情',
  preview: '预览', tagNamePh: '标签名称', addTag: '添加标签',
  nameNeeded: '需要名称', nameNeededMsg: '请输入标签名称。',
  tagExists: '标签已存在', tagExistsMsg: '已经有名为“{name}”的标签。',
  removeTag: '删除标签？',
  removeTagMsg: '从标签列表中删除“{name}”？\n已经记录了这个标签的日子会保留它。',
  addPastTitle: '补记过去的经期', editTitle: '编辑经期',
  startDate: '开始日期', endDate: '结束日期', stillGoing: '还在持续（暂无结束日期）',
  pickDates: '请选择日期。',
  cantAdd: '无法添加这次经期', cantSaveDates: '无法保存这些日期',
  errEndBefore: '结束日期早于开始日期。',
  errOnlyRecent: '只有最近一次经期可以设为“还在持续”。',
  errOverlap: '这些日期与记录中的另一次经期重叠。',
  alreadyStarted: '已经开始',
  alreadyStartedMsg: '你的经期已记录为 {date} 开始。',
  alreadyLogged: '已经记录过', alreadyLoggedMsg: '今天已经是经期。',
  noPeriod: '当前没有进行中的经期',
  noPeriodMsg: '要修改过去的日期，请在“历史记录”中点按那次经期，然后选择“编辑”。',
  deleteTitle: '删除经期？',
  deleteMsg: '删除 {date} 开始的经期？\n各天记录的标签会保留。',
  historyTitle: '📖 历史记录',
  periodsSince: '自 {year} 年以来共 {n} 次经期',
  noPeriods: '还没有经期记录',
  addBtn: '➕ 添加',
  periodDaysLeg: '经期天数',
  historyLegend: '灰色条 = 周期长度 · 点按经期来编辑',
  todayEnd: '今天', now: '当前',
  periodFrom: '{date} 开始的经期',
  editDates: '✏️ 编辑日期', deleteBtn: '🗑️ 删除',
  moreTitle: '⚙️ 更多',
  backupData: '备份与数据',
  backUpNow: '立即备份', saveToFiles: '把文件存到“文件” App',
  restore: '从备份恢复', restoreSub: '用备份文件替换全部数据',
  importHist: '导入经期历史', importSub: 'Excel、CSV 或电脑版备份',
  privacy: '隐私',
  appLock: '应用锁', lockOnSub: '开启 · 4 位密码', lockOffSub: '关闭 · 可选密码',
  whereData: '我的数据在哪里？', whereSub: '只在这台 iPhone 上',
  whereMsg: '你记录的所有内容只保存在这台 iPhone 上的这个 App 里。\n\n' +
    '这个 App 不会连接互联网：App 里的安全规则会阻止连接。你安装它的网站只提供了 App 本身，永远看不到你的数据。\n\n' +
    '从主屏幕删除 App 会同时删除它的数据，所以请在“文件”中保留一份备份（iCloud 云盘是个好地方）。',
  app: '应用',
  howPred: '预测是怎么算的', howPredSub: '日历、推迟的周期和PMS',
  howPredMsg: '1. 正常周期：上次经期开始日 + 你的平均周期（最近 12 次的中位数）。可能范围来自最近 24 个周期的波动。\n\n' +
    '2. 比平时晚：App 只参考过去持续时间至少这么长的周期。\n\n' +
    '3. PMS已开始：App 会学习PMS开始后通常多少天来经期，并让预测向它靠拢。在记录满 {total} 个周期之前，' +
    '会把PMS和日历结合起来；之后完全以PMS为准。每个周期请记录你第一次注意到PMS的那一天。\n\n' +
    '点按“下次经期”卡片上的“如何预测？”，可以看到今天的日期是怎么算出来的。预测只是估计，不是医疗建议。',
  checkUpdate: '检查更新', updateReady: '有可用更新（版本 {v}）',
  versionInUse: '当前版本：{v} · 只在你点按时更新',
  privateOffline: '私密且离线。不会通过互联网发送任何内容。',
  language: '🌐 语言',
  neverBackedUp: '从未备份',
  lastBackupToday: '上次备份：今天', lastBackupYesterday: '上次备份：昨天',
  lastBackupDays: '上次备份：{n} 天前',
  backupSaved: '💾 备份已保存', backupDownloaded: '💾 备份已下载', backupNotSaved: '备份未保存',
  periodLogged: '🌸 经期已记录',
  reminderMsg: '现在是备份的好时机。\n{last}。\n\n点按“立即备份”，然后选择“存储到‘文件’”（例如 iCloud 云盘 › PersonalCare）。',
  cantRestore: '无法恢复这个文件',
  notBackupLooks: '这看起来不是 PersonalCare 备份文件。',
  notBackup: '这不是 PersonalCare 备份文件。',
  replaceAll: '替换全部数据？',
  replaceAllMsg: '用这个备份替换 App 里的全部数据？\n（{n} 次经期，{m} 个记录日）\n\n提示：如果不确定，请先备份当前数据。',
  restoredToast: '♻️ 备份已恢复',
  couldNotRead: '无法读取这个文件',
  foundMsg: '找到 {n} 次经期，从 {d1} 到 {d2}。',
  addSkip: '添加：加入 {n} 次新经期，跳过 {m} 次与已有记录重叠的经期。',
  addOnly: '添加：加入 {n} 次新经期。',
  replaceExplain: '替换：用这些经期替换你现有的经期（每天的标签会保留）。',
  importTitle: '导入经期历史',
  addToHistory: '添加到我的记录', replaceHistory: '替换我的记录',
  nothingToAdd: '没有可添加的内容', nothingToAddMsg: '文件中的每次经期都已经在你的记录里了。',
  imported: '已导入', importedMsg: '已导入 {n} 次经期。',
  noEndNote: '有 {n} 次经期没有结束日期或天数，所以按 1 天保存。你可以在“历史记录”中用“编辑”修正。',
  notXlsx: '这个文件不是有效的 Excel（.xlsx）文件。',
  noExcel: '这台 iPhone 无法打开 Excel 文件。请把表格另存为 CSV 再导入。',
  appleHealth: '“APPLE 健康”App 的导出文件太大，手机无法读取。请在电脑版中导入 export.zip，然后在那里备份，再在这里恢复。',
  noPeriodsFound: '这个文件中没有找到经期。\n\nExcel 或 CSV 请使用名为“Start”的列（经期开始日期），' +
    '以及名为“End”（结束日期）或“Days”（持续天数）的列。',
  badDate: '日期有误：{text}',
  enterPasscode: '输入密码', wrongPasscode: '密码错误', forgot: '忘记了？',
  forgotTitle: '忘记密码了？',
  forgotMsg: '密码无法找回。你可以重置 App：这会清除这台手机上的全部数据并移除密码。之后请从“文件”中恢复最新的备份。',
  eraseReset: '清除并重置',
  areYouSure: '确定吗？', areYouSureMsg: '这台手机上的所有经期和记录日都将被删除。',
  yesErase: '是的，全部清除',
  pin4: '4 位数字', pinAgain: '再次输入相同的 4 位数字', setPasscode: '设置密码',
  pinExact: '请输入正好 4 位数字。', pinDiff: '两次输入的密码不一致。',
  notAvailable: '此处不可用',
  notAvailableMsg: '应用锁需要通过 https:// 地址打开 App 才能使用（就像安装在你 iPhone 上那样）。',
  lockTurnOn: '开启应用锁',
  lockTurnOnMsg: '打开 App 时，以及 App 在后台超过 1 分钟后，会要求输入这个密码。\n\n' +
    '它能挡住随手翻看的人，但不会加密你的数据。如果忘记密码，唯一的办法是清除 App 数据并恢复备份。',
  lockOnToast: '🔒 应用锁已开启',
  lockIsOn: '应用锁已开启', lockIsOnMsg: '更改还是关闭密码？',
  changePin: '更改密码', turnOff: '关闭', lockOffToast: '🔓 应用锁已关闭',
  newPin: '新密码', newPinMsg: '选择一个新的 4 位密码。', pinChanged: '🔒 密码已更改',
  updates: '更新', updatesMsg: '通过 https:// 地址安装 App 后才能使用更新。',
  offline: '你已离线', offlineMsg: '请连接互联网以检查更新。',
  checking: '正在检查…',
  couldNotCheck: '无法检查', couldNotCheckMsg: '检查更新失败，请稍后再试。',
  upToDate: '已是最新版本', upToDateMsg: '你使用的是最新版本（{v}）。',
  updateAvail: '有可用更新',
  updateAvailMsg: '版本 {v} 已准备好。现在更新吗？\n更新不会影响你的数据。',
  updateNow: '立即更新',
  couldNotSave: '无法保存', couldNotSaveMsg: '你的 iPhone 不允许 App 保存这次修改。',
  couldNotReadData: '无法读取你的数据',
  couldNotReadDataMsg: '无法读取已保存的数据。请在“更多”中恢复备份。',
};

// Built-in tags: shown in Chinese, but always saved under their English name.
const TAG_ZH = {
  'Insomnia': '失眠', 'Eczema': '湿疹',
  'Emotionally Fragile': '情绪脆弱', 'Breast Soreness': '乳房胀痛', 'Cramps': '腹痛',
  'Night Sweats': '夜间盗汗', 'Acne': '长痘', 'Craving': '猪瘾犯了',
  'In Pain': '太痛了', 'On Pain Killer': '止痛药', 'Sweating': '出汗', 'Diarrhea': '腹泻',
  'Sleep All Day': '躺板板', 'Nauseous': '恶心', 'Little Blood': '一丢丢血',
};

// tr('key', {n: 3}) -> the text in the chosen language, with {n} filled in
function tr(key, vars) {
  const v = vars || {};
  let s = LANG === 'zh' && key in ZH ? ZH[key] : EN[key];
  if (s === undefined) return key;
  if (typeof s === 'function') s = s(v);
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
}
function tagLabel(name) { return (LANG === 'zh' && TAG_ZH[name]) || name; }
