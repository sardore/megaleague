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
const repeat = (n, draw) => Array.from({length:n}, (_,i) => draw(i)).join('');
const group = (transform, body) => '<g transform="'+transform+'">'+body+'</g>';
const box = (color,x,y,w,h,r) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#${color}"/>`;
const rays = (color,opacity) => `<g opacity="${opacity}" transform="translate(120 65)">${repeat(16,i=>group('rotate('+i*22.5+')',path(color,'M0 0L-12-155H13Z')))}</g>`;
const ring = (color,cx,cy,r) => `<circle fill="none" stroke="#${color}" stroke-width="1.1" cx="${cx}" cy="${cy}" r="${r}"/>`;
const tiers = (y,color) => path(color,`M0 ${y}Q120 ${y+42} 240 ${y}V140H0Z`);
const seating = repeat(4,row=>repeat(45,i=>{
  const x=3+i*5.3+(row%2)*2, y=66+7*row+20*(1-((x-120)/120)**2);
  return circle(['3663a1','b6e9ff','fcd472','639cd0','ff9165','78c9dc','467fb6'][(i*3+row*5+i*i)%7],x,y,1.3);
}));
const pennant = path('355b96','M58 77V25h1.6v52Z')+circle('fff8d5',59,25,1.6)+
  path('db3b43','M58 27Q49 23 40 28T21 27L30 36 23 44Q33 47 42 42T58 42Z')+
  path('ff7950','M58 27Q49 23 40 28T21 27L30 36Q40 36 45 32T58 31Z')+
  path('ffdb64','M49 30L54 33 49 38 45 34Z');
const stands = mirror(pennant+path('356492','M0 78V48L34 63V52L68 68V55L91 75V90Z')+
  group('translate(69 38) rotate(15)',box('224975',-8,-3,16,11,2)+box('365e98',-1,7,2,32,0)+
  repeat(6,i=>circle('fffadb',i%3*4.6-4.6,Math.floor(i/3)*4.6,1.85))))+
  tiers(60,'ffeca4')+tiers(63,'294e8a')+seating+tiers(92,'72d7da')+tiers(95,'254883')+tiers(102,'19365e')+
  path('64b6a5','M0 140Q120 72 240 140Z')+path('357ca2','M0 140Q120 80 240 140Z')+path('184375','M0 140Q120 88 240 140Z');
const confetti = repeat(28,i=>{
  const x=45+i*37%148, y=6+i*i*5%87;
  return group('translate('+x+' '+y+') rotate('+i*43+')',box(['ffca48','ff7754','fff4c7','7ff6fc'][i%4],-1,-2,2,4,.55));
});
const handles = mirror(path('b7551b','M91 33H75Q66 33 68 44Q71 72 103 76V67Q83 65 79 44H92Z')+
 path('ffbc39','M91 32H75Q66 32 68 43Q73 68 103 73V68Q78 61 76 40H92Z')+
 path('fff390','M91 32H75Q66 32 68 43Q71 35 77 35H91Z')+
 path('ef4a3b','M73 51Q69 63 60 68L68 67 71 74 77 54Z')+path('aa2f3c','M73 51L81 50 83 55 77 57Z'));
const cup = handles+
 path('ae481c','M85 27H155Q152 74 129 82L127 90Q127 97 141 100V105H99V100Q113 96 113 90L111 82Q88 74 85 27Z')+
 path('ffae27','M89 31H151Q149 71 126 80L124 90Q124 98 139 100H101Q113 96 113 90L111 80Q90 70 89 31Z')+
 path('ffda4e','M88 31H122L118 80V93L113 98H107Q114 95 114 89L112 80Q90 70 88 31Z')+
 path('fff49b','M93 31H100Q100 63 113 77Q97 67 93 31ZM140 31H144Q143 56 132 68Q140 50 140 31Z')+
 box('c15e1e',85,27,70,7,2)+box('ffad2e',82,21,76,10,3)+box('ffe15e',82,21,59,9,3)+box('ffffb3',83,21,73,3,1.5)+
 box('fff8c2',94,21,11,9,1)+box('b95d1c',109,82,22,5,2)+box('ffe881',109,81,22,3,1.5)+
 circle('b75722',120,57,22)+circle('ffdc58',120,55,22)+circle('1b335d',120,55,19)+circle('205a93',120,54,16.5)+
 path('316fa5','M104 57Q107 33 132 43L109 67Z')+ring('fff2a5',120,55,20)+
 path('fda12d','M120 40L125 50 136 51 128 59 130 70 120 65 110 70 112 59 104 51 115 50Z')+
 path('ffde44','M120 39L125 49 136 50 128 57 130 67 120 62 110 67 112 57 104 50 115 49Z')+
 path('fffbb4','M120 39V54L104 50 115 49ZM120 54L130 67 120 62Z')+
 box('ffdf60',100,98,40,6,2)+path('132846','M96 102H144L149 117H91Z')+path('395085','M96 102H115L110 117H91Z')+
 box('b15a21',87,116,66,7,2)+box('ffda53',87,115,66,5,2)+box('ffb442',106,105,28,8,1.5)+box('ffea89',107,105,26,4,1)+
 circle('a66530',109,109,1)+circle('a66530',131,109,1);
const laurel = mirror(path('eda129','M89 110Q66 102 64 73Q69 99 89 107Z')+
  repeat(6,i=>group('translate('+(64+i*i*.91)+' '+(76+i*6.2)+') rotate('+(-7+i*13)+')',
    path('ffca49','M0 0Q-10-1-11-10Q-1-9 0 0ZM0 0Q-1-10 5-13Q8-5 0 0Z')+path('fff28a','M0 0L-11-10Q-1-9 0 0ZM0 0Q-1-10 5-13Z'))));
save('league',
 sky('1658ad','8af2ff')+rays('fffac4',.13)+circle('fff2ad',120,69,51)+
 mirror(path('a1e4ff','M0 12Q17 8 23 23Q42 18 47 42Q60 39 67 50H0Z')+
  path('fffbdd','M0 28Q14 21 24 35Q39 33 39 43H54Q60 43 61 47H0Z'))+stands+confetti,
 laurel+group('translate(12 4) scale(.9)',cup)+spark(86,23,1.45)+spark(151,63)+spark(65,59,.66)+spark(156,21,.7)+spark(101,98,.64));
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
