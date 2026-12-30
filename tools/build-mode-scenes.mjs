// 240×140. Keep the emblem inside the centre square for portrait crops.
// 리그전(league-*.svg)은 여기서 만들지 않는다. 손으로 그린 원본을 그대로 쓴다.
import { writeFileSync } from "node:fs";
const path = (color,d) => `<path fill="#${color}" d="${d}"/>`;
const circle = (color,x,y,r) => `<circle fill="#${color}" cx="${x}" cy="${y}" r="${r}"/>`;
const mirror = s => s+'<g transform="translate(240 0) scale(-1 1)">'+s+'</g>';
const spark = (x,y,r=1) => `<g transform="translate(${x} ${y}) scale(${r})">`+path('fffae1','M0-7Q0 0 6 0Q0 0 0 7Q0 0-6 0Q0 0 0-7Z')+'</g>';
const sky=(a,b)=>`<defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#${a}"/><stop offset="1" stop-color="#${b}"/></linearGradient></defs><rect width="240" height="140" fill="url(#s)"/>`;
function save(name,back,front){
  for(const [layer,body] of Object.entries({back,front})) writeFileSync('assets/media/modes/'+name+'-'+layer+'.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 140">${body}</svg>\n`);
}
const repeat = (n, draw) => Array.from({length:n}, (_,i) => draw(i)).join('');
const group = (transform, body) => '<g transform="'+transform+'">'+body+'</g>';
const box = (color,x,y,w,h,r) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#${color}"/>`;
const rays = (color,opacity) => `<g opacity="${opacity}" transform="translate(120 65)">${repeat(16,i=>group('rotate('+i*22.5+')',path(color,'M0 0L-12-155H13Z')))}</g>`;
const sword=(base,edge)=>path('243352','M77 21L97 25 146 74 154 67 161 74 151 84 166 99 155 110 139 96 130 105 123 98 131 88 81 39Z')+
 path(base,'M80 24L95 28 144 77 134 87 84 37Z')+path(edge,'M80 24L95 28 144 77 139 82Z')+
 path('ffbd4b','M126 98L154 70 159 75 131 103Z')+path('ffc956','M150 101L159 92 164 98 155 107Z');
save('online',sky('264394','59e5ff')+rays('cffeff',.18)+circle('d6f5ef',120,67,52)+mirror(path('5195ae','M0 35L48 66 72 49 112 104V140H0Z')+path('316181','M0 86L65 68 114 121V140H0Z'))+path('204674','M0 105Q120 77 240 105V140H0Z'),
 '<g transform="translate(240 0) scale(-1 1)">'+sword('bf5843','ff9d77')+'</g>'+sword('79cdeb','ffffff')+spark(120,59,1.2)+spark(120,33)+spark(158,55,.6)+spark(80,59,.6));
const pillars=mirror(path('4c223e','M0 0H62V84L83 112H0Z')+path('843650','M60 0H80V12H75V92H79V107H57Z')+path('eb7955','M72 12H75V92H72Z'));
save('boss',sky('762455','ff6937')+rays('ffbd6d',.18)+circle('ffab53',120,65,49)+pillars+path('511e3b','M0 109L120 92 240 109V140H0Z'),
 mirror(path('53243b','M84 21H96V43L113 60 96 80V99H84V77L100 60 84 45Z'))+
 path('ffeca6','M94 28H146Q145 46 124 60Q145 76 146 96H94Q95 76 116 60Q94 46 94 28Z')+
 path('b73b38','M99 39H141L121 59V76L141 92H99L119 76V59Z')+
 path('60223a','M81 20H159V31H81ZM81 95H159V105H81Z')+
 path('ffbc48','M81 19H159V24H81ZM81 94H159V99H81Z')+box('fff5b4',84,19,36,3,1)+box('fff5b4',84,94,36,3,1)+spark(98,33)+spark(147,71));
save('cave',sky('101d43','43c79c')+rays('7bffad',.11)+circle('84d7a4',120,63,46)+mirror(path('234352','M0 0H90L82 25 73 18 64 65 51 49 56 92 95 118V140H0Z'))+path('172d43','M0 110L78 89 126 103 170 87 240 100V140H0Z'),
 path('264650','M81 67V51Q81 20 120 20T159 51V72L142 84V100H98V84Z')+
 path('d5efb4','M81 60V47Q81 15 120 15T159 47V67L142 78V94H98V78L81 69Z')+
 path('87ba94','M120 15Q159 15 159 47V67L142 78V94H120Z')+
 mirror(path('1c3245','M88 45L115 55Q114 72 99 68Q88 64 88 45Z')+circle('baf953',103,59,5)+circle('f5ff92',103,58,2.4)+path('264650','M109 83H114V95H109Z'))+
 path('508573','M101 26L111 30 107 39 117 31 109 27 115 16 110 17Z')+path('264650','M114 78L120 67 126 78Z')+spark(77,37)+spark(162,83));
