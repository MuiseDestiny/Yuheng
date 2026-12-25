export const dimensions = ["逻辑推理", "数学推理", "空间推理", "规律归纳", "多步推理", "指令遵循"];
export const levels = new Map([[6,"快速"], [18,"标准"], [36,"深度"]]);

function integer(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function shuffle(values) {
  const items = [...values];
  for (let i = items.length - 1; i > 0; i--) {
    const j = integer(0,i);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// Each indirect relation joins two known positions. The constraints fix every position.
function ordering(depth) {
  const order = shuffle("ABCDEFGH").slice(0, 5 + Math.floor(depth / 2));
  const clues = [];
  for (let i = 1; i < order.length; i++) {
    const j = integer(0,i-1);
    clues.push(integer(0,1) ? `${order[i]} 在 ${order[j]} 右边第 ${i-j} 格` : `${order[j]} 在 ${order[i]} 左边第 ${i-j} 格`);
  }
  return [`将 ${[...order].sort().join("、")} 各放入一排连续空格，每格一个。${shuffle(clues).join("；")}。按从左到右的顺序只输出连写的大写字母。`, order.join("")];
}

function combinations(depth) {
  const red = integer(4,9 + depth), blue = integer(5,10 + depth), green = integer(3,8 + depth);
  const limit = integer(2,Math.min(red,blue) - 1);
  const count = (n,k) => {
    let result = 1;
    for (let i = 1; i <= k; i++) result = result * (n-i+1) / i;
    return result;
  };
  const size = limit + 2 + Math.floor(depth/2);
  let ways = 0;
  for (let r = limit; r < size; r++) {
    for (let b = 1; b <= size-r; b++) {
      ways += count(red,r) * count(blue,b) * count(green,size-r-b);
    }
  }
  return [`有 ${red} 个红球、${blue} 个蓝球、${green} 个绿球，每个球编号不同。从中不放回地选 ${size} 个，至少 ${limit} 个红球且至少 1 个蓝球，不计顺序。共有多少种选法？只输出十进制整数。`, String(ways)];
}

function spatial(depth) {
  const size = 4 + depth;
  const cells = shuffle(Array.from({length:size*size},(_,i)=>i)).slice(0,3 + Math.floor(depth/2));
  let points = cells.map(cell=>[Math.floor(cell/size)+1,cell%size+1]);
  const format = pairs => pairs.map(pair=>pair.join(",")).join(";");
  const start = format(points);
  const operations = ["顺时针旋转90度","左右翻转","沿左上到右下的对角线翻转","逆时针旋转90度"];
  // Alternate rotations and reflections to avoid immediately undoing the previous step.
  const moves = [];
  for (let i=0; i<2+Math.floor(depth/2); i++) {
    const choices = i%2 ? [operations[1],operations[2]] : [operations[0],operations[3]];
    moves.push(choices[integer(0,1)]);
  }
  for (const move of moves) {
    points = points.map(([r,c]) => {
      if (move === operations[0]) return [c,size+1-r];
      if (move === operations[1]) return [r,size+1-c];
      if (move === operations[2]) return [c,r];
      return [size+1-c,r];
    });
  }
  return [`${size}×${size} 方格中，从左上角开始，行向下、列向右，均从1编号。标记依次在 ${start}（行,列）。对整张方格依次进行${moves.join("、")}。按原标记顺序只输出变换后的坐标，用英文逗号分隔行列、英文分号分隔各点，不加空格或括号。`,format(points)];
}

function pattern(depth) {
  // Give the hypothesis space explicitly so extrapolation has a unique answer.
  const a = integer(2,5 + depth), b = integer(2,8 + depth), gap = integer(1,5);
  const rule = integer(0,2);
  const f = (x,y) => [x*a + y*b, x*y + a*x + b, x*x + a*y + b][rule];
  const x = integer(2,9), y = integer(3,10);
  const pairs = [[x,y],[x+1,y],[x+2,y],[x,y+1],[x+1,y+1],[x+gap+2,y+gap]];
  const last = pairs.pop();
  const examples = shuffle(pairs).map(([u,v])=>`(${u},${v})→${f(u,v)}`);
  return [`一台机器把 (x,y) 映射成整数，规则是 ax+by、xy+ax+b、x²+ay+b 三者之一，a 和 b 是固定正整数。已知 ${examples.join("，")}。求 (${last.join(",")}) 的输出，只输出整数。`,String(f(...last))];
}

function tracking(depth) {
  const cards = shuffle("123456789").slice(0,5+Math.floor(depth/2));
  const initial = cards.join("");
  const actions = [];
  for (let i = 0; i < 4 + depth; i++) {
    const from = integer(0,cards.length-2), to = integer(from+1,cards.length-1);
    if (i%3 === 0) {
      cards.splice(from,to-from+1,...cards.slice(from,to+1).reverse());
      actions.push(`翻转第${from+1}至${to+1}位（含两端）`);
    } else if (i%3 === 1) {
      cards.unshift(cards.splice(to,1)[0]);
      actions.push(`将第${to+1}位抽出放到最前`);
    } else {
      [cards[from],cards[to]] = [cards[to],cards[from]];
      actions.push(`交换第${from+1}位与第${to+1}位`);
    }
  }
  return [`初始数字串为 ${initial}。每步按当前串从左到右重新从1编号。依次${actions.join("；")}。只输出最终数字串。`,cards.join("")];
}

function instructions(depth) {
  const alphabet = shuffle("ABCDEFGHJKLMNPQRSTUVWXYZ").slice(0,6+depth);
  const modulus = integer(3,6);
  const residue = integer(0,modulus-1);
  const numbers = shuffle(Array.from({length:80},(_,i)=>i+10)).slice(0,alphabet.length);
  const pairs = alphabet.map((letter,i)=>[letter,numbers[i]]);
  const descending = Boolean(integer(0,1));
  const separator = shuffle(["/","-","|"])[0];
  const answer = pairs.filter(([,n])=>n%modulus !== residue)
    .sort((a,b)=>descending ? b[1]-a[1] : a[1]-b[1])
    .map(([ch],i)=>i%2 ? ch.toLowerCase() : ch).join(separator);
  return [`给定 ${pairs.map(p=>p.join(":")).join("，")}。删除数字除以 ${modulus} 余 ${residue} 的项，按数字${descending ? "降" : "升"}序排列。只输出排序后的字母，第1、3、5等奇数位用大写，偶数位用小写，用英文字符 ${separator} 连接，不加空格。若无剩余项则只输出 EMPTY。`,answer || "EMPTY"];
}

const generators = [ordering,combinations,spatial,pattern,tracking,instructions];
export function createPaper(size) {
  if (!levels.has(size)) throw new Error("请选择 6、18 或 36 题");
  const questions = [];
  const prompts = new Set();
  for (let attempts = 0; questions.length < size; attempts++) {
    if (attempts > size * 4) throw new Error("无法生成足够的不同题目，请重试");
    const i = questions.length;
    const axis = i % dimensions.length;
    const depth = Math.floor(i / dimensions.length);
    const [prompt,answer] = generators[axis](depth);
    if (prompts.has(prompt)) continue;
    prompts.add(prompt);
    questions.push({axis,prompt,answer});
  }
  return questions;
}

export function gradeAnswer(question, text) {
  const answer = text.trim();
  if (question.axis === 5) return answer === question.answer;
  return answer.normalize("NFKC").replace(/\s*([,;])\s*/g,"$1") === question.answer;
}

export function intelligenceScore(questions, answers) {
  const axes = dimensions.map(()=>({correct:0,answered:0,total:0}));
  let correct = 0, answered = 0, totalMs = 0, tokens = 0;
  questions.forEach(({axis},index)=>{
    const bucket = axes[axis];
    bucket.total++;
    const response = answers[index];
    if (!response || response.error) return;
    answered++;
    bucket.answered++;
    totalMs += response.ms;
    if (tokens !== null) tokens = response.tokens == null ? null : tokens + response.tokens;
    if (response.correct) {
      correct++;
      bucket.correct++;
    }
  });
  const complete = answered === questions.length;
  return {axes,correct,answered,score:complete ? 100 * correct / questions.length : null,
    averageMs:answered ? totalMs / answered : null, tokens:answered ? tokens : null};
}
