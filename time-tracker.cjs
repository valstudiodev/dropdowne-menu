const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const chalk = require('chalk');
const Table = require('cli-table3');

const DAILY_GOAL_HOURS = 3;
const STATS_FILE = path.join(process.cwd(), 'stats.json');

// --- Допоміжні функції ---
const loadStats = () => {
   if (!fs.existsSync(STATS_FILE)) return { sessions: [] };
   try { return JSON.parse(fs.readFileSync(STATS_FILE, 'utf8')); }
   catch (e) { return { sessions: [] }; }
};

const formatTime = (s) => {
   const h = Math.floor(s / 3600);
   const m = Math.floor((s % 3600) / 60);
   const sec = s % 60;
   return `${String(h).padStart(2, '0')}г ${String(m).padStart(2, '0')}хв ${String(sec).padStart(2, '0')}с`;
};

// --- Логіка команд ---
const arg = process.argv[2];

if (arg === 'start') {
   const startTime = Date.now();
   let isFinished = false;

   console.log(chalk.bgBlue.white(' TRACKER ') + chalk.cyan(' Сесія розпочата: ' + new Date().toLocaleTimeString()));

   // Запускаємо сервер (використовуємо npx vite для прямого запуску без зайвих npm-обгорток)
   const child = spawn('npx', ['vite'], { stdio: 'inherit', shell: true });

   const finish = () => {
      if (isFinished) return;
      isFinished = true;

      const diff = Math.floor((Date.now() - startTime) / 1000);
      if (diff > 2) { // зберігаємо, якщо працювали довше 2 секунд
         const data = loadStats();
         data.sessions.push({ start: new Date(startTime).toISOString(), duration: diff });
         fs.writeFileSync(STATS_FILE, JSON.stringify(data, null, 2));
         console.log('\n' + chalk.bgGreen.black(' SAVED ') + ` Додано: ${formatTime(diff)}`);
      }
      process.exit();
   };

   process.once('SIGINT', finish);
   process.once('SIGTERM', finish);
   child.on('exit', finish);
}

else if (arg === 'stat') {
   const stats = loadStats();
   if (!stats.sessions.length) {
      console.log(chalk.yellow('\nℹ️ Статистика порожня.'));
   } else {
      const table = new Table({
         head: [chalk.blue('Дата'), chalk.blue('Час роботи'), chalk.blue('Прогрес')],
         colWidths: [15, 20, 25]
      });

      const daily = {};
      let total = 0;

      stats.sessions.forEach(s => {
         const d = new Date(s.start).toLocaleDateString();
         daily[d] = (daily[d] || 0) + s.duration;
         total += s.duration;
      });

      Object.keys(daily).sort().forEach(d => {
         const goalSec = DAILY_GOAL_HOURS * 3600;
         const percent = Math.min(Math.floor((daily[d] / goalSec) * 100), 100);
         const bar = chalk.green('█'.repeat(Math.floor(percent / 7))) + chalk.gray('░'.repeat(14 - Math.floor(percent / 7)));
         table.push([d, formatTime(daily[d]), `${bar} ${percent}%`]);
      });

      console.log(chalk.bold.magenta('\n📊 ВАШ ПРОГРЕС:'));
      console.log(table.toString());
      console.log(chalk.bold.bgGreen.black(` УСЬОГО: ${formatTime(total)} `) + '\n');
   }
}



