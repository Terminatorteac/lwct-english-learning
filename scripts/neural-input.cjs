// Collect exactly the same sentence text as the reader.
const fs = require('fs');
const source=fs.readFileSync('index.html','utf8');
const start=source.indexOf('const storyLibrary=');
const end=source.indexOf('\n];',start);
if(start<0||end<0)throw Error('Story library not found');
const stories=JSON.parse(source.slice(start+'const storyLibrary='.length,end+2));
const readings=JSON.parse(fs.readFileSync('reading-library.json','utf8'));
const split=s=>[...new Intl.Segmenter('en',{granularity:'sentence'}).segment(s)].map(x=>x.segment.trim()).filter(Boolean);
const texts=new Set(readings.flatMap(x=>split(x.en)));
for(const story of stories)for(const groups of story.sentences)texts.add(groups.map(g=>g.en).join(' '));
texts.add('Hello! Welcome to your English lesson. Let’s learn together.');
fs.writeFileSync('neural-input.json',JSON.stringify([...texts]));
console.log('Reading sentences:',texts.size,'stories:',stories.length,'new readings:',readings.length);
