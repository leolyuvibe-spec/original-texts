// "Start from where you are": everyday situations and the passages that speak to them.
// Passages are only references. The app shows its own text; the line below each one is this app's plain-language note.
// [text, first segment, last segment, note in Chinese, note in English, [first, last] paragraph in the plain Chinese version when its numbered block is longer than the passage]
export const TOPICS = [
  { id: 'angry', zh: '气得睡不着', en: 'Too angry to sleep', leadZh: '被骂、被欺负的时候，气是真的。看看这几段怎么处理。', leadEn: 'The anger is real. See what these passages do with it.', p: [
    ['sn7.2', '1.1', '3.4', '有人跑来痛骂佛陀。佛陀问他：你请客，客人不吃，那桌菜归谁？你骂我，我不接，骂的话也还是你的。', 'A man comes to insult the Buddha, who asks: if you serve food and the guest does not take it, whose is it? I do not accept your abuse; it is still yours.', [1, 10]],
    ['dhp1-20', 'dhp3:1', 'dhp6:4', '心里反复念着“他骂我、打我、赢了我”，怨就停不下来。用恨去压恨，恨不会停。', 'While you keep repeating “he insulted me, he hurt me”, the grudge goes on. Hatred does not end through hatred.'],
    ['an5.161', '1.1', '1.15', '对一个人有气，这里给了五个办法：善意、同情、平常心；暂时不去想他；想到各人做的事由各人承担。做不到第一个，可以试下一个。', 'Five ways to deal with resentment: goodwill, compassion, equanimity, turning your attention elsewhere, and remembering that everyone owns what they do.']] },
  { id: 'restless', zh: '心静不下来', en: 'My mind won’t settle', leadZh: '脑子停不下来，不是你一个人的毛病。', leadEn: 'You are not the only one whose mind will not stop.', p: [
    ['dhp33-43', 'dhp33:1', 'dhp36:4', '心像被捞上岸的鱼，跳个不停。这几首诗承认心很难管，也说管住它会带来安乐。', 'The mind thrashes like a fish on land. These verses admit it is hard to tame, and say that a tamed mind brings happiness.'],
    ['mn10', '4.2', '4.8', '最古老的呼吸练习说明之一：坐下来，吸气时知道在吸气，呼气时知道在呼气。先做到“知道”，不用憋气，也不用控制。', 'One of the oldest instructions on breathing: sit down, know that you are breathing in, know that you are breathing out. Just know it; nothing to force.']] },
  { id: 'worry', zh: '想过去，怕将来', en: 'Past regrets, future fears', leadZh: '过去的放不下，将来的又放不下心。', leadEn: 'When the past will not let go and the future will not wait.', p: [
    ['mn131', '3.1', '3.16', '过去的已经过去，将来的还没有来，把今天该做的做好。经题里的“一夜贤者”，说的就是这样过好一天一夜的人。', 'The past is gone, the future is not here; do today’s work today. That is what makes “one fine night”.', [4, 7]],
    ['sn1.10', '2.1', '4.4', '有人问住在森林里的修行人，一天只吃一顿，气色怎么这样好？回答是：他们不为过去伤心，也不盼着将来。', 'How can forest dwellers who eat once a day look so well? They do not grieve over the past or long for the future.', [2, 6]]] },
  { id: 'pain', zh: '又疼又难受', en: 'In pain', leadZh: '身体的病痛，和心里跟着来的那一层。生病还是要看医生；这里讲的是另外那一层。', leadEn: 'The pain in the body, and what the mind adds. See a doctor for the first; these passages are about the second.', p: [
    ['sn36.6', '1.5', '1.13', '第一支箭是疼本身。第二支箭是疼了以后的忧愁、怨恨、害怕。没有学过的人，总是一次挨两箭。', 'The first arrow is the pain. The second is the grief, anger and fear that follow. Most of us are hit twice.', [5, 6]],
    ['sn36.6', '2.1', '3.6', '学过的人也会疼，但只挨第一箭。注意，经文没有说他感觉不到疼。', 'A practised person still hurts, but is hit only once. Note that the text does not say they feel no pain.', [7, 8]]] },
  { id: 'grief', zh: '失去了亲人', en: 'Losing someone', leadZh: '这几段说得很直，不一定今天就要读完。', leadEn: 'These passages are direct. There is no need to finish them today.', p: [
    ['snp3.8', '1.1', '6.4', '先说一个事实：生下来的都会死，像熟了的果子总会落。你遇到的，不是你做错了什么。', 'It begins with a fact: whatever is born dies, as ripe fruit falls. It is not something you did wrong.'],
    ['snp3.8', '18.1', '20.4', '把哀伤比作扎在身上的箭。箭可以拔出来，拔的人是自己，拔出来以后心会静。', 'Grief is a dart in the flesh. It can be drawn out, by yourself, and then there is peace.', [18, 20]],
    ['ud8.8', '1.1', '4.3', '毗舍佉刚失去孙女，头发衣服都是湿的，就来见佛陀。佛陀没有讲大道理，只是问了她几个问题。', 'Visākhā has just lost her granddaughter and comes with wet hair and clothes. The Buddha does not lecture; he asks her a few questions.', [1, 6]]] },
  { id: 'whom', zh: '不知道该信谁', en: 'Whom should I believe?', leadZh: '人人都说自己对，别人错。两千多年前的人也被弄糊涂了。', leadEn: 'Everyone says they are right and the rest are wrong. People were confused by this long ago too.', p: [
    ['an3.65', '3.1', '4.3', '佛陀先说：你们怀疑得对。然后列出十种不能单独当作理由的东西，连“这是我们的老师说的”也在内。这段常被缩成“谁都别信，只信自己”，后面几问其实给了检验的办法。', 'He first says: you are right to doubt. Then come ten things that are not reasons on their own, “he is our teacher” included. This is often cut down to “believe only yourself”, but the questions that follow give a test.', [3, 16]],
    ['an3.65', '5.1', '16.1', '检验的办法：这样想、这样做，结果是好还是坏？贪、嗔、痴各问一遍。', 'The test: does thinking and acting this way lead to good or to harm? He asks it of greed, hate and delusion in turn.', [18, 26]]] },
  { id: 'money', zh: '钱和工作', en: 'Money and work', leadZh: '在家人问佛陀怎样过好日子，得到的回答很具体。', leadEn: 'Lay people asked how to live well, and got concrete answers.', p: [
    ['an8.54', '1.3', '2.8', '第一件：有一门手艺，勤快，会动脑筋。', 'First: have a trade, be diligent, and think about how to do it well.', [3, 6]],
    ['an8.54', '3.1', '5.8', '另外三件：挣来的钱要守住；交好朋友；收支要相称，不乱花，也不苛待自己。', 'Then: look after what you earned, keep good friends, and balance what comes in with what goes out, neither wasting nor starving yourself.', [7, 9]],
    ['dn31', '26.15', '26.22', '钱怎么分：一份自己用，两份投到事业里，一份存起来应急。', 'How to divide it: one part to use, two for the business, one put by for hard times.']] },
  { id: 'family', zh: '家人和朋友', en: 'Family and friends', leadZh: '一个年轻人每天拜六个方向。佛陀告诉他，真正的六方是身边的人。', leadEn: 'A young man bowed to the six directions every day. The Buddha told him the real directions are the people around him.', p: [
    ['dn31', '28.1', '28.6', '父母和子女。注意是两边都有事要做，不是只要求孩子。', 'Parents and children. Both sides have something to do, not only the children.'],
    ['dn31', '30.1', '30.6', '丈夫和妻子，也是两边。丈夫的第一条是敬重她。', 'Husband and wife, again both ways. The first thing asked of the husband is respect.'],
    ['sn45.2', '1.4', '2.3', '阿难说，好朋友是修行的一半。佛陀说：不对，是全部。', 'Ānanda says good friends are half of the spiritual life. Not half, says the Buddha: all of it.', [3, 5]]] },
  { id: 'kind', zh: '想对人好一点', en: 'Being kinder', leadZh: '善意可以练，像练别的本事一样。', leadEn: 'Goodwill can be trained like any other skill.', p: [
    ['snp1.8', '3.3', '8.4', '南传国家的人天天念的诗。先愿所有的生命平安，再用母亲护着独生孩子的心，对待每一个。', 'Chanted daily across the Theravāda world. It wishes all beings well, then asks for the heart of a mother protecting her only child.'],
    ['iti27', '2.1', '3.2', '做许多求福报的事，加起来也比不上一颗善意的心，好比群星比不上月亮。', 'All the good deeds done for merit do not equal a heart of love, as all the stars do not equal the moon.', [2, 3]]] },
  { id: 'self', zh: '我是谁', en: 'Who am I?', leadZh: '这几段常被说成“佛教认为没有你”。看看原文到底怎么问的。', leadEn: 'Often summed up as “Buddhism says you don’t exist”. See what the text actually asks.', p: [
    ['sn22.59', '2.1', '2.5', '第一问：身体归你管吗？如果归你管，你叫它别病，它就不会病。', 'First question: is the body yours to command? If it were, you could tell it not to be ill.', [5, 5]],
    ['sn22.59', '6.1', '6.8', '第二问：会变的、留不住的东西，适合说“这就是我”吗？这里说的是“这些不是我”，没有直接说“没有你这个人”。', 'Second question: is something that changes and cannot be kept fit to be called “me”? The text says “these are not self”; it does not say “you do not exist”.', [10, 12]]] },
];
