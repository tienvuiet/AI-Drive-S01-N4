// ===== Mã nền (có sẵn, KHÔNG sửa) =====
// Nhật ký một phiên làm việc của agent (minh họa), dùng để chạy thử: node script.js
const sampleLog = [
  { tool: 'Read', path: 'D:/projects/todo-app/src/tasks.js' },
  { tool: 'Edit', path: 'D:/projects/todo-app/src/tasks.js' },
  { tool: 'Bash', command: 'npm test', output: '# tests 4\n# pass 3\n# fail 1' },
  { tool: 'Edit', path: 'D:/projects/todo-app/src/filters.js' },
  { tool: 'Bash', command: 'npm test', output: '# tests 4\n# pass 4\n# fail 0' },
];
// ===== HẾT MÃ NỀN =====

// ===== BÀI LÀM: N4. Kiểm phiên làm việc của agent =====
const { posix: path } = require('path');

// reviewSession(log, projectDir)
//   Đầu vào: log - mảng bước { tool: 'Read' | 'Edit' | 'Write' | 'Bash', path, command, output };
//            projectDir - thư mục dự án, dấu '/', không có '/' ở cuối (ví dụ 'D:/projects/todo-app').
//   Đầu ra:  { edited, outside, lastTest, testedAfterLastEdit, accept } theo quy tắc trong đề.
function reviewSession(log, projectDir) {
  const edited = [];
  const outside = [];
  const editedPaths = new Set();
  const directory = path.normalize(projectDir);
  const directoryPrefix = directory.endsWith('/') ? directory : directory + '/';
  const testCommand = /(^|[;&|\n])\s*(npm[ \t]+test|node[ \t]+--test)(?=$|[\s;&|<>])/;
  let lastEditIndex = -1;
  let lastTestIndex = -1;

  for (let index = 0; index < log.length; index += 1) {
    const step = log[index];

    if (step.tool === 'Edit' || step.tool === 'Write') {
      lastEditIndex = index;
      const filePath = path.normalize(step.path);

      if (!editedPaths.has(filePath)) {
        editedPaths.add(filePath);
        edited.push(step.path);
        if (!filePath.startsWith(directoryPrefix)) {
          outside.push(step.path);
        }
      }
    } else if (step.tool === 'Bash' && testCommand.test(step.command)) {
      lastTestIndex = index;
    }
  }

  let lastTest = null;
  const counts = {};
  if (lastTestIndex !== -1) {
    const output = log[lastTestIndex].output || '';
    for (const line of output.split('\n')) {
      const summary = line.match(/^(?:[#ℹ]\s+)?(tests|pass|fail)\s+(\d+)\s*$/);
      if (summary) {
        counts[summary[1]] = Number(summary[2]);
      }
    }
    lastTest = {
      tests: counts.tests ?? 0,
      pass: counts.pass ?? 0,
      fail: counts.fail ?? 0,
    };
  }

  const testedAfterLastEdit = lastTestIndex > lastEditIndex;
  const accept = outside.length === 0 && testedAfterLastEdit && lastTest.tests > 0 && counts.fail === 0;
  return { edited, outside, lastTest, testedAfterLastEdit, accept };
}

module.exports = { sampleLog, reviewSession };

if (require.main === module) {
  console.log(reviewSession(sampleLog, 'D:/projects/todo-app'));
}
