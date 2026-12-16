/* The list of biomes and the list of quest types.
   A quest file calls BQ.registerQuest({...}); see README.md for the fields. */
BQ.biomes = [
  { id: 'plains', name: 'Plains', ore: ['#f0965a', '#c25f2c', '#ffc79b'] },
  { id: 'forest', name: 'Forest', ore: ['#d8dfe6', '#93a1b0', '#ffffff'] },
  { id: 'desert', name: 'Desert', ore: ['#ffd04a', '#c98a14', '#fff0a8'] },
  { id: 'cave',   name: 'Cave',   ore: ['#5fe0d0', '#1f9c97', '#d0fff6'] },
  { id: 'lava',   name: 'Lava world', ore: ['#ff8c42', '#c7361b', '#ffe08a'] }
];
BQ.biome = id => BQ.biomes.find(b => b.id === id);

BQ.quests = [];
BQ.registerQuest = function (quest) {
  const need = ['id', 'name', 'skills', 'levels', 'generate', 'mount', 'check'];
  const gone = need.filter(k => !quest[k]);
  if (gone.length) throw new Error('Quest ' + quest.id + ' is missing: ' + gone.join(', '));
  BQ.quests.push(quest);
};
BQ.quest = id => BQ.quests.find(q => q.id === id);

/* A level opens when the one before it has been finished once. */
BQ.isOpen = (quest, n) => n === 1 || BQ.save.timesDone(quest.id, n - 1) > 0;
BQ.nextLevel = quest => {
  for (let n = 1; n <= quest.levels.length; n++) if (!BQ.save.timesDone(quest.id, n)) return n;
  return quest.levels.length;
};
