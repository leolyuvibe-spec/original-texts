// "Start from where you are": everyday situations and the passages that speak to them.
// Passages are only references. The app shows its own text; the line below each one is this app's plain-language note.
// [book, chapter, first verse, last verse, note in Chinese, note in English]
export const TOPICS = [
  { id: 'tired', zh: '太累了', en: 'Worn out', leadZh: '累到不想说话的时候，这几段不催你。', leadEn: 'For days when you have nothing left.', p: [
    ['MAT', 11, 28, 30, '耶稣叫累了的人到他那里去，应许的是安息。“轭”是套在牛肩上拉车犁地的木架，他说自己的轭好负，担子不重。', 'Jesus calls people who are worn out and promises rest. A yoke is the wooden frame an ox pulls with; his, he says, is easy to bear.'],
    ['PSA', 23, 1, 6, '把自己比作一只有人照看的羊：有草吃，有水喝，走黑路的时候也有人在旁边。', 'The speaker is a sheep with a good shepherd: food, water, and company on the dark road.'],
    ['ISA', 40, 28, 31, '说给觉得自己被神忘记了的人听（见前面第 27 节）。年轻人也会累倒，这里不把累当成丢脸的事。', 'Spoken to people who felt God had forgotten them (see verse 27). Even the young collapse; being tired is no disgrace here.']] },
  { id: 'worry', zh: '担心明天', en: 'Worried about tomorrow', leadZh: '钱、身体、孩子、工作。两千年前的人担心的也是这些。', leadEn: 'Money, health, children, work: people worried about the same things then.', p: [
    ['MAT', 6, 25, 34, '“不要忧虑”不是叫人不做事。飞鸟也要觅食。这里问的是：担心本身，能让你多活一刻吗？', '“Do not worry” is not “do nothing”; birds still look for food. The question is whether worrying itself adds an hour.'],
    ['PHP', 4, 6, 7, '保罗写这封信时人在监狱里。他的办法很具体：把担心的事一件一件说给神听。', 'Paul wrote this in prison. His advice is concrete: say each worry out loud, in prayer.'],
    ['PSA', 55, 22, 22, '只有一句：把重担卸给神。诗的前半说，他被一个知心朋友出卖了。', 'One line: hand the burden to God. Earlier in the poem the speaker has been betrayed by a close friend.']] },
  { id: 'angry', zh: '气得睡不着', en: 'Too angry to sleep', leadZh: '被欺负、被冤枉，气是真的。看看这几个人怎么处理。', leadEn: 'The anger is real. See what these people did with it.', p: [
    ['ROM', 12, 17, 21, '不报复，不等于说对方没错。这里说，讨回公道的事交给神，你能做的是不被恶胜过。', 'Not taking revenge is not saying it was fine. Justice is left to God; your part is not to be changed by the evil.'],
    ['JAS', 1, 19, 20, '次序很实用：先听，慢一点说，再慢一点发火。', 'A practical order: listen first, speak slowly, get angry more slowly still.'],
    ['PRO', 15, 1, 1, '一句顶用的老话：软话能把火压下去，硬话把火点起来。', 'An old saying that still works: a soft answer turns anger away.'],
    ['GEN', 50, 15, 21, '约瑟年轻时被亲哥哥卖掉。多年后哥哥们落在他手里，他哭了，说了这番话。', 'Joseph was sold by his own brothers. Years later they are in his power, and this is what he says.']] },
  { id: 'forgive', zh: '原谅不了一个人', en: 'I can’t forgive someone', leadZh: '原谅很难，经文也没有说它容易。如果对方现在还在伤害你，先保护自己、找人帮忙，那是另一件事。', leadEn: 'Forgiving is hard, and the text does not pretend otherwise. If someone is still hurting you, safety and help come first.', p: [
    ['MAT', 18, 21, 35, '彼得问：原谅七次够了吧？耶稣讲了一个欠债的故事。一千万银子是一辈子也还不清的数目，十两银子大约是一百天的工钱。', 'Is seven times enough, Peter asks. Jesus answers with a story about two debts: one no lifetime could repay, one worth about a hundred days’ wages.'],
    ['COL', 3, 12, 14, '写给一群天天要相处的人：彼此包容，彼此原谅，像换上一件衣服那样，每天穿上。', 'Written to people who have to live together: put on patience the way you put on clothes, daily.']] },
  { id: 'grief', zh: '失去了亲人', en: 'Losing someone', leadZh: '这几段没有急着说“别难过”。', leadEn: 'None of these passages hurries to say “don’t be sad”.', p: [
    ['JHN', 11, 32, 36, '朋友死了，耶稣到了坟前，先做的事是哭。这是圣经里很短的一节。', 'A friend has died. Before anything else, Jesus weeps.'],
    ['PSA', 34, 18, 18, '伤心的人不是被丢下的人。这首诗说，神靠近的正是他们。', 'The broken-hearted are not the abandoned ones; the poem says God is near to them.'],
    ['ECC', 3, 1, 8, '哭有时，笑有时。哀伤有它自己的时候，不必赶。', 'A time to weep and a time to laugh. Grief has its own time and need not be rushed.']] },
  { id: 'regret', zh: '做错了事', en: 'I did something wrong', leadZh: '后悔的人，往往觉得自己没有脸回去。', leadEn: 'People who regret something often feel they cannot go back.', p: [
    ['LUK', 15, 11, 24, '小儿子花光家产，想好了一套认错的话才敢回家。话还没说完，父亲已经跑过来抱住他。', 'The younger son wastes everything and rehearses an apology. His father runs to him before he can finish it.'],
    ['PSA', 51, 1, 12, '诗前的题注说，这是大卫做了大错事之后写的。他没有找借口，只求神给他造一颗干净的心。', 'The heading calls it David’s prayer after a grave wrong. No excuses, only: make me a clean heart.']] },
  { id: 'why', zh: '为什么是我受苦', en: 'Why me?', leadZh: '圣经里有人直接这样质问神，而且这些话被保留了下来。', leadEn: 'People in the Bible put this question to God directly, and their words were kept.', p: [
    ['HAB', 1, 2, 4, '先知开口就是抱怨：我喊了这么久，你为什么不听？', 'The prophet begins with a complaint: how long must I cry out before you listen?'],
    ['JOB', 42, 1, 6, '好人约伯失去了一切。朋友说一定是他有罪，全书否定了这个说法。最后他没有得到“为什么”的答案，但得到了回应。', 'Job, a good man, loses everything. His friends say he must have sinned; the book rejects that. He never learns why, but he is answered.'],
    ['HAB', 3, 17, 19, '同一位先知，在书的结尾说：就算树不结果、圈里没有牛羊，我仍要欢喜。两段中间，是他和神的一场争辩。', 'The same prophet at the end: even with no fruit and no flocks, he will still rejoice. Between the two lies his argument with God.']] },
  { id: 'money', zh: '钱', en: 'Money', leadZh: '缺钱，或者被钱牵着走，都在这里。', leadEn: 'Too little of it, or too much of your life spent on it.', p: [
    ['PRO', 30, 8, 9, '一个少见的祷告：不要让我穷，也不要让我富，够吃就好。', 'An unusual prayer: neither poverty nor riches, only enough.'],
    ['1TI', 6, 6, 10, '常被误引成“钱是万恶之根”。原文说的是“贪爱钱财”。', 'Often misquoted as “money is the root of all evil”. The text says the love of money.'],
    ['MAT', 6, 19, 24, '你的钱放在哪里，心就跟到哪里。', 'Where your treasure is, your heart will follow.']] },
  { id: 'others', zh: '怎样待人', en: 'How to treat people', leadZh: '最常被引用的几句，放回原来的场合再读一遍。', leadEn: 'The most quoted lines, read again where they were first said.', p: [
    ['LUK', 10, 25, 37, '有人问“谁是我的邻舍”，想划一条线。耶稣讲的故事里，停下来救人的是撒玛利亚人，那时犹太人和他们互不来往。', '“Who is my neighbour?” was meant to draw a line. In the story, the one who stops is a Samaritan; Jews and Samaritans kept apart.'],
    ['MAT', 7, 12, 12, '想要别人怎样待你，就先怎样待人。注意它是主动的：不只是“不要做”，而是“去做”。', 'Do for others what you would want done for you. Note that it is active: not only “don’t harm”, but “do”.'],
    ['MIC', 6, 8, 8, '三件事：做公正的事，喜爱怜悯，谦卑地与神同行。', 'Three things: act justly, love mercy, walk humbly with God.']] },
];
