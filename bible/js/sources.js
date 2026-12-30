import { WITHOUT } from './config.js';
const OUT = { jk1955: '日文 口语译', ko1961: '韩文 改译本' };
const T = [
 ['中文和合本（简体、繁体）', 'Chinese Union Version', '1919 年', 'open-bibles', '公有领域', 'Public domain'],
 ['中文文理和合译本', 'Chinese Union Version, Classical Chinese', '1919 年', 'scrollmapper/bible_databases', '公有领域', 'Public domain'],
 ['免费的易读圣经 FEB（中文白话，只有新约）', 'Free Easy-to-read Bible, plain Chinese, New Testament only', '© 2022 Free Bible Ministry, Inc.', 'eBible.org', 'CC BY-SA 4.0', 'CC BY-SA 4.0'],
 ['英文 King James Version', 'King James Version', '1769', 'open-bibles', '公有领域（英国境内由王室授权）', 'Public domain (Crown patent within the UK)'],
 ['英文 American Standard Version', 'American Standard Version', '1901', 'scrollmapper/bible_databases', '公有领域', 'Public domain'],
 ['英文 World English Bible', 'World English Bible', '', 'open-bibles, eBible.org', '公有领域', 'Public domain'],
 ['英文 Berean Standard Bible', 'Berean Standard Bible', '', 'berean.bible', '公有领域（2023 年起）', 'Public domain since 2023'],
 ['泰文 Thai KJV', 'Thai KJV', '© 2003 Philip Pope', 'eBible.org', 'CC BY-NC-ND 4.0，原文照录', 'CC BY-NC-ND 4.0, reproduced verbatim'],
 ['缅甸文 耶德逊译本', 'Burmese, Judson', '1835 年', 'eBible.org', '公有领域', 'Public domain'],
 ['印地文 Indian Revised Version', 'Hindi Indian Revised Version', '© Bridge Connectivity Solutions', '', 'CC BY-SA 4.0', 'CC BY-SA 4.0'],
 ['越南文 1934', 'Vietnamese 1934', '1934', 'scrollmapper/bible_databases', '公有领域', 'Public domain'],
 ['日文 口语译', 'Japanese Colloquial (Kōgo-yaku)', '1954/1955', 'open-bibles', '在日本保护期已满', 'Copyright expired in Japan'],
 ['韩文 改译本', 'Korean Revised Version', '1961', 'scrollmapper/bible_databases', '在韩国保护期已满', 'Copyright expired in Korea'],
 ['德文 Luther', 'German Luther Bible', '1912', 'open-bibles', '公有领域', 'Public domain'],
 ['法文 Louis Segond', 'French, Louis Segond', '1910', 'gratis-bible/bible', '公有领域', 'Public domain'],
 ['法文 Martin', 'French, David Martin', '1744', 'scrollmapper/bible_databases', '公有领域', 'Public domain'],
 ['西班牙文 Reina-Valera', 'Spanish Reina-Valera', '1909', 'open-bibles', '公有领域', 'Public domain'],
 ['葡萄牙文 Bíblia Portuguesa Mundial', 'Portuguese, Bíblia Portuguesa Mundial', '', 'open-bibles, eBible.org', '公有领域', 'Public domain'],
 ['俄文 主教会议译本', 'Russian Synodal Version', '1876', 'open-bibles', '公有领域', 'Public domain'],
 ['阿拉伯文 Van Dyck', 'Arabic, Van Dyck', '1865', 'eBible.org', '公有领域', 'Public domain'],
 ['希伯来文、希腊文逐词资料与词典', 'Hebrew and Greek word data and lexicons', '', 'Tyndale House Cambridge 与 <a href="https://www.STEPBible.org" target="_blank" rel="noopener">STEPBible.org</a>（<a href="https://STEPBible.github.io/STEPBible-Data" target="_blank" rel="noopener">STEPBible-Data</a>：TAHOT、TAGNT、TBESH、TBESG）', 'CC BY 4.0。本 App 做了格式转换：新约正文取 1881 年 Westcott-Hort 版所有的词，其他版本多出来的词放在〔 〕里', 'CC BY 4.0. Changes made: reformatted; the New Testament text shows the words of the 1881 Westcott-Hort edition, and words found only in other editions stand in 〔 〕'],
 ['串珠', 'Cross references', '', '<a href="https://www.openbible.info/labs/cross-references/" target="_blank" rel="noopener">OpenBible.info</a>', 'CC BY；每节保留相关度最高的若干条', 'CC BY; the most relevant for each verse are kept'],
 ['简繁对照表', 'Simplified–Traditional table', '', 'OpenCC', 'Apache 2.0', 'Apache 2.0'],
 ['字体', 'Fonts', '', 'Gentium Book Plus, Noto Serif, Noto Serif Hebrew, LXGW WenKai, Zhuque Fangsong, EB Garamond, Alegreya, Noto Serif JP, Klee One, Zen Old Mincho, Noto Serif KR, Gowun Batang, Nanum Myeongjo, Cardo, Amiri', 'SIL OFL 1.1', 'SIL OFL 1.1'],
];
const li = e => '<ul>' + T.filter(r => !WITHOUT.some(v => OUT[v] === r[0])).map(r => `<li><b>${r[e]}</b>${r[2] ? `${e ? ', ' : '，'}${r[2]}` : ''}${e ? '. ' : '。'}${r[4 + e]}${e ? '.' : '。'}${r[3] ? `<br><small>${e ? 'Source: ' : '来源：'}${r[3]}</small>` : ''}</li>`).join('') + '</ul>';
export const SOURCES = {
 zh: `<p>本 App 完全免费，不做内购，也不含广告。下面有的译本只许非商业使用，因此 App 必须一直保持免费。</p><h2>经文与资料</h2>${li(0)}<h2>节号怎样对齐</h2><p>各语言圣经分节的方法不完全相同，例如《诗篇》的题注算不算一节。为了能对着读，这里统一采用中文和英文圣经的分节，经文本身没有改动。各译本依据的古代抄本不同，有的译本会少几节，或者把几节并成一节，页面上会注明。</p><p>本 App 收录六十六卷。各种圣经收录的书卷不完全相同：俄文主教会议译本还有诗篇第 151 篇、但以理书的附加部分、玛拿西祷言等内容，这一版暂时没有放进来。</p><h2>怎样核对</h2><p>每个版本的经文都由程序与来源文件逐字对照过，只改了排版和节号，没有改动文字。</p><h2>本 App 编写的内容</h2><p>白话解读、术语、各卷介绍和中文词义由本 App 借助 AI 撰写，是待审校的初稿，页面上标着“解读”。它只解释经文的字面意思和背景，不代表任何教会的立场。AI 的回答标着“AI 讲解，不是经文”；回答里引用的经文由 App 从自己的版本里取出，不由 AI 书写。除中文、英文外的界面文字和部分卷名也是初稿，需要母语者审校。</p><h2>还没有收录的语言</h2><p>僧伽罗文、高棉文、老挝文圣经目前没有查到允许 App 使用的开放授权译本，所以没有收录；取得许可后再加。</p><h2>隐私</h2><p>书签、阅读位置和 AI 密钥只存在这台设备上。提问时，问题和相关经文会直接发给你选的 AI 服务商。说话用的是浏览器或系统自带的语音识别，有些浏览器会把声音发到它自己的服务器去识别；不想这样可以打字。</p>`,
 en: `<p>This app is free, with no purchases and no advertising. Some versions allow only non-commercial use, so it has to stay that way.</p><h2>Texts and data</h2>${li(1)}<h2>Verse numbers</h2><p>Bibles divide verses differently; for example, some count the title of a psalm as a verse. To line versions up, this app uses the numbering of English and Chinese Bibles throughout. The words are unchanged. Versions follow different ancient manuscripts, so some lack a few verses or join verses together; the page says so.</p><p>This app has sixty-six books. Bibles differ in what they include: the Russian Synodal Bible also has Psalm 151, additions to Daniel, the Prayer of Manasseh and other parts, which are not shown in this version yet.</p><h2>Checking</h2><p>Every version was compared letter by letter with its source file by a program. Only layout and verse numbers were changed, never the words.</p><h2>Written for this app</h2><p>The Chinese explanations, glossary, book introductions and Chinese word glosses were drafted with AI help and await review. They explain the wording and background and take no church’s position. AI answers are labelled as such; the passages they point to are taken from this app’s own text, never written by the AI. Interface text other than Chinese and English, and some book names, are also first drafts.</p><h2>Not included yet</h2><p>Sinhala, Khmer and Lao Bibles, because we found no licence that lets an app use them.</p><h2>Privacy</h2><p>Bookmarks, reading position and the AI key stay on this device. When you ask a question, it goes with the passage straight to the AI provider you chose. Speech recognition is the one built into your browser or system, and some browsers send the sound to their own servers; you can type instead.</p>`,
};
