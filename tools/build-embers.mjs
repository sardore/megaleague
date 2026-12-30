// Volcanic islands share the 120 × 170 coordinate system of the road.
import { writeFileSync } from "node:fs";
const p = (c,d) => `<path fill="#${c}" d="${d}"/>`;
const group = (t, svg) => `<g transform="${t}">${svg}</g>`;
const light = (y, r) => `<circle cy="${y}" r="${r}" fill="url(#glow)"/>`;
const island = p("241a32","M-40 0L-34 23-18 33-13 43 3 53 20 41 23 32 34 25 40 1Z")+
 p("5b2e47","M-40 0L-34 23-18 33-13 43 3 53 0 14Z")+
 p("7d384c","M-34 17L-14 21-18 33-34 23ZM0 30L14 24 4 48Z")+
 p("bc4951","M-41 0L0 21 41 0 39 10 19 21 16 32 14 23 0 30-22 20-25 28-26 17-40 10Z")+
 p("ff9644","M-40 0L0 19 40 0 40 5 0 24-9 20-12 36-13 17-40 6Z")+
 p("e67854","M-42 0Q-43-2-39-4L-3-22H3L40-4Q44-1 41 1L4 20Q0 22-4 20Z")+
 p("804151","M-40 1L0-19 40 1 0 20Z")+p("53283d","M-27 4L0-8 31 1 2 15Z");
const flame = p("ff5c28","M-13 1Q-27-13-14-31L-11-21Q-9-32-1-39L-3-56Q11-49 12-26L17-36Q28-5 10 2Z")+
 p("ffb325","M-10 1Q-18-5-12-21L-6-14Q-7-23 4-37Q2-22 10-20L13-25Q17-1 6 2Z")+
 p("fff596","M-6 1Q-11-7 0-21Q2-11 8-9Q10 4 1 4Z")+
 p("ffd266","M-20-41L-19-51-15-47-16-41ZM13-47L16-57 19-52 16-47Z");
const crystal = p("ff7143","M0 4L-13-4-13-36 0-58 12-36 12-5Z")+
 p("fff7ab","M0-58L-3-29-13-36Z")+p("ffd970","M0-58L12-36-3-29Z")+
 p("bb3052","M-3-29L12-36 12-5 0 4Z")+p("ffb867","M-13-36L-3-29-12-12ZM12-36L-2-10-3-29Z");
const hammer = p("ac5a41","M-3 0V-43H4V0Z")+p("ffb75c","M-3 0V-43H0V0Z")+
 p("ffbb76","M-22-47L-18-52H17L21-47V-33H-22Z")+p("41233c","M-22-47H21V-33H-22Z")+
 p("a95755","M-22-47H-14V-33H-22ZM16-47H21V-33H16Z")+p("ffc164","M-6-47H5V-33H-6Z")+p("fff4b5","M-1-45L3-40-1-35-5-40Z");
const art={
 crater: p("69314c","M-34-3L-12-40 12-40 34-3 0 12Z")+p("342037","M0 12L10-38 34-3Z")+light(-38,47)+
   p("ff6526","M-24-23L-12-43 12-43 26-19 10-27 14-4 5-13-3-32-22-6-11-28Z")+p("ffda68","M-17-34L-11-43H12L18-31 4-35 4-23-3-37Z")+group("translate(0 -44) scale(.62)",flame),
 spires: light(-20,57)+group("translate(-15 -4) scale(.76) rotate(-22)",crystal)+group("translate(15 -5) scale(.69) rotate(24)",crystal)+group("translate(0 5) scale(1.14)",crystal)+
   p("ffffce","M-13-56Q-12-45-3-45Q-13-44-13-34Q-14-45-24-45Q-13-46-13-56ZM22-27L24-21 30-19 24-17 22-11 20-17 14-19 20-21Z"),
 kiln: p("43223a","M-26-5V-31L-13-48V-67H13V-48L26-31V-5L0 8Z")+p("9b4350","M-26-5V-31L-13-48V-62H0V8Z")+
   p("db6550","M-18-68H18V-59H-18ZM-28-32H28V-25H-28ZM-16-48H16V-42H-16Z")+p("ffc561","M-18-68H18V-65H-18ZM-28-32H28V-29H-28ZM-16-48H16V-45H-16Z")+
   light(-10,37)+p("421935","M-16 5V-9A16 16 0 0 1 16-9V5Z")+p("ffc84d","M-12 5V-9A12 12 0 0 1 12-9V5Z")+group("translate(0 2) scale(.42 .33)",flame)+
   p("ffe381","M-20 2H20L24 8H-24ZM-7-74L-3-85 1-79-2-73ZM9-80L13-90 16-86 14-79Z"),
 forge: p("3b293d","M-22 6L-12-12-30-20-37-31H35L23-15 11-12 21 6Z")+p("7d5062","M-37-31H-4L-10-20-28-20ZM-11-13H4L-4 5H-22Z")+
   p("ff9157","M-37-31L-18-39H28L35-31ZM-24 3H21L23 8H-25Z")+p("ffdb80","M-37-31H35V-28H-34Z")+light( -34,27)+group("translate(-9 -32) rotate(33)",hammer)+p("ffe98e","M-31-41L-39-52-31-48ZM-23-52L-24-65-19-58Z"),
 flare:p("49243e","M-11 2L-6-13-19-27H19L6-13 11 2Z")+p("de6944","M-21-27H-2V-13H-7ZM-14-1H14L17 4H-17Z")+p("ffd165","M-22-31H22V-25H-22ZM-10-13H10V-9H-10Z")+light(-43,55)+group("translate(0 -31)",flame),
 basalt:p("ffb03c","M-34 0L0-17 34 0 0 17Z")+p("64364b","M-26 0L0-13 26 0 0 13Z")
};
for (const [name, piece] of Object.entries(art)) {
  writeFileSync('assets/media/road/isle-'+name+'.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -100 120 170"><defs><radialGradient id="glow"><stop stop-color="#ffac37"/><stop offset="1" stop-color="#ff5124" stop-opacity="0"/></radialGradient></defs>${island+piece}</svg>\n`);
}
