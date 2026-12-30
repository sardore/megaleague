// 240×140. Keep the emblem inside the centre square for portrait crops.
import { writeFileSync } from "node:fs";
const path = (color,d) => `<path fill="#${color}" d="${d}"/>`;
const circle = (color,x,y,r) => `<circle fill="#${color}" cx="${x}" cy="${y}" r="${r}"/>`;
const mirror = s => s+'<g transform="translate(240 0) scale(-1 1)">'+s+'</g>';
const spark = (x,y,r=1) => `<g transform="translate(${x} ${y}) scale(${r})">`+path('fffae1','M0-7Q0 0 6 0Q0 0 0 7Q0 0-6 0Q0 0 0-7Z')+'</g>';
const sky=(a,b)=>`<defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#${a}"/><stop offset="1" stop-color="#${b}"/></linearGradient></defs><rect width="240" height="140" fill="url(#s)"/>`;
function save(name,back,front){
  for(const [layer,body] of Object.entries({back,front})) writeFileSync('assets/media/modes/'+name+'-'+layer+'.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 140">${body}</svg>\n`);
}
const arena = (light,dark) => path(light,'M0 60Q120 109 240 60V140H0Z')+
 path(dark,'M0 64Q120 111 240 64V140H0Z')+
 mirror(Array.from({length:9},(_,i)=>circle(i%3?'9ccadd':'fff0af',i*12,78+Math.sin(i*.19)*21,1.4)).join(''));
const star = 'M120 43L125 54 137 55 128 64 130 76 120 70 110 76 112 64 103 55 115 54Z';
save('league',
 sky('4777ab','ffd78e')+circle('ffe4a1',120,76,58)+
 mirror(path('fff2c9','M0 45H84Q83 39 70 39Q60 23 45 34Q22 27 0 39Z')+path('375b83','M34 90V57H54V71H67V48H71V90Z')+path('ef6a49','M68 46V30L48 37Z'))+
 arena('76d3c3','284a70')+path('447498','M0 124Q120 76 240 124V140H0Z')+path('1e395a','M0 130Q120 85 240 130V140H0Z'),
 mirror(path('efa03a','M92 38H68Q69 71 103 73L106 68Q83 66 79 46H94Z')+path('ffde72','M93 34H67L68 40H94Z'))+
 path('f59e32','M85 29H155Q155 70 129 82L127 93Q128 100 143 103V112H97V103Q112 100 113 93L111 82Q85 70 85 29Z')+
 path('ffdb61','M85 29H120V105H98Q118 98 113 83Q86 68 85 29Z')+
 path('fff0ab','M91 32H100Q99 57 109 69Q94 59 91 32Z')+
 path('c67c31','M82 31H158V36H82Z')+path('ffed97','M82 26Q82 24 85 24H155Q158 24 158 26V32H82Z')+
 circle('be6d34',120,59,21)+circle('264565',120,58,19)+path('ffdc62',star)+
 path('243452','M97 103H143L148 118H92Z')+path('52678a','M97 103H120V118H92Z')+path('f6ab43','M88 116H152V122H88Z')+
 path('ffdd75','M102 100H138V104H102Z')+spark(83,25,1.6)+spark(155,69)+spark(73,78,.7)+spark(166,29,.6));
const sword=(base,edge)=>path('243352','M77 21L97 25 146 74 154 67 161 74 151 84 166 99 155 110 139 96 130 105 123 98 131 88 81 39Z')+
 path(base,'M80 24L95 28 144 77 134 87 84 37Z')+path(edge,'M80 24L95 28 144 77 139 82Z')+
 path('ffbd4b','M126 98L154 70 159 75 131 103Z')+path('ffc956','M150 101L159 92 164 98 155 107Z');
save('online',sky('3b82c8','b4e7dc')+circle('d6f5ef',120,67,52)+mirror(path('5195ae','M0 35L48 66 72 49 112 104V140H0Z')+path('316181','M0 86L65 68 114 121V140H0Z'))+path('204674','M0 105Q120 77 240 105V140H0Z'),
 '<g transform="translate(240 0) scale(-1 1)">'+sword('bf5843','ff9d77')+'</g>'+sword('79cdeb','ffffff')+spark(120,33)+spark(158,55,.6)+spark(80,59,.6));
const pillars=mirror(path('4c223e','M0 0H62V84L83 112H0Z')+path('843650','M60 0H80V12H75V92H79V107H57Z')+path('eb7955','M72 12H75V92H72Z'));
save('boss',sky('862645','f57937')+circle('ffab53',120,65,49)+pillars+path('511e3b','M0 109L120 92 240 109V140H0Z'),
 mirror(path('53243b','M84 21H96V43L113 60 96 80V99H84V77L100 60 84 45Z'))+
 path('ffeca6','M94 28H146Q145 46 124 60Q145 76 146 96H94Q95 76 116 60Q94 46 94 28Z')+
 path('b73b38','M99 39H141L121 59V76L141 92H99L119 76V59Z')+
 path('60223a','M81 20H159V31H81ZM81 95H159V105H81Z')+
 path('ffbc48','M81 19H159V24H81ZM81 94H159V99H81Z')+spark(98,33)+spark(147,71));
save('cave',sky('172f47','50b9a0')+circle('84d7a4',120,63,46)+mirror(path('234352','M0 0H90L82 25 73 18 64 65 51 49 56 92 95 118V140H0Z'))+path('172d43','M0 110L78 89 126 103 170 87 240 100V140H0Z'),
 path('264650','M81 67V51Q81 20 120 20T159 51V72L142 84V100H98V84Z')+
 path('d5efb4','M81 60V47Q81 15 120 15T159 47V67L142 78V94H98V78L81 69Z')+
 path('87ba94','M120 15Q159 15 159 47V67L142 78V94H120Z')+
 mirror(path('1c3245','M88 45L115 55Q114 72 99 68Q88 64 88 45Z')+circle('baf953',103,59,5)+path('264650','M109 83H114V95H109Z'))+
 path('264650','M114 78L120 67 126 78Z')+spark(77,37)+spark(162,83));
