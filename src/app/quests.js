import { STAGES } from "./road.js";
import { ACHIEVEMENTS, achievementProgress } from "./achievements.js";

// Use the same reset boundary on every device, independent of local timezone.
export const questDay = (now = Date.now()) => new Date(now + 9 * 3600000).toISOString().slice(0, 10);
const daily = [
  ["battles", "첫 출전", "대전 1회 완료", 1, 1],
  ["adventure", "발자국", "모험 2회 도전", 2, 2],
  ["wins", "승리의 깃발", "대전 누적 3승", 3, 2]
];
export function questLog(saved, day = questDay()) {
  const count = key => saved?.day === day ? Math.max(0, Math.floor(Number(saved[key]) || 0)) : 0;
  return { day, battles: count("battles"), adventure: count("adventure"), wins: count("wins"),
    draws: count("draws"), progress: achievementProgress(saved?.progress), collected: Array.isArray(saved?.collected) ? saved.collected.filter(k => typeof k === "string" && (k.startsWith("life/") || k.startsWith(day + "/"))) : [] };
}
export function objectives(log, road, size) {
  const list = [];
  function add(group, key, title, detail, goal, tickets, current, category = null) {
    const id = group + "/" + key, done = log.collected.includes(id);
    list.push({ id, title, detail, goal, tickets, current: Math.min(goal, current), done, ready: !done && current >= goal, daily: group !== "life", category });
  }
  for (const [key, ...row] of daily) add(log.day, key, ...row, log[key]);
  add(log.day, "draws", "새 얼굴", "카드 1장 뽑기", 1, 1, log.draws);
  for (const [id, title, tickets] of [["1-3","첫 갈림길",2],["1-10","숲의 수호자",4],["2-10","심해 돌파",5],["3-10","화산의 정상",8],["4-10","사막 횡단",10],["4-20","황금 피라미드",12]]) {
    add("life",id,title,id+" 클리어",1,tickets,Number(road.cleared(id)),"adventure");
  }
  const opened = STAGES.filter(s => s.chest && road.opened(s.id)).length;
  add("life","chests","보물 사냥꾼","모험 상자 3개 열기",3,3,opened,"adventure");
  for (const n of [16,30,50]) add("life","cards"+n,"수집가 "+n,"서로 다른 캐릭터 "+n+"종 보유",n,n===16?2:5,size,"growth");
  for (const [id, title, detail, goal, tickets, category, key] of ACHIEVEMENTS) {
    const current = key === "cards" ? size : (log.progress?.[key] || 0);
    add("life",id,title,detail,goal,tickets,current,category);
  }
  return list;
}
