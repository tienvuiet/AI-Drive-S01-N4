// kiem.js - công cụ tự kiểm dùng chung cho bài tập về nhà AIDD Session 01.
// Chỉ dùng thư viện có sẵn của Node (bản 18 trở lên). Mỗi bài có một tệp kiem_tra.js ngắn
// gọi các hàm ở đây; sinh viên chạy trong thư mục của bài:  node kiem_tra.js
//
// Công cụ chỉ kiểm những điều đã viết thành mục kiểm. Nó không đọc được lý do bạn ghi trong
// tra_loi.md và không thay việc đọc diff: giảng viên chấm phần đó theo tiêu chí của bài.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const MOC_NEN = '// ===== Mã nền (có sẵn, KHÔNG sửa) =====';
const HET_NEN = '// ===== HẾT MÃ NỀN =====';

function chuanDong(chu) {
  return String(chu).replace(/\r\n/g, '\n');
}

function bam(chu) {
  return crypto.createHash('sha256').update(chuanDong(chu)).digest('hex').slice(0, 16);
}

// Một lần kiểm: gom các mục "Đạt" / "Chưa đạt", in kết luận, trả mã thoát.
function taoBaiKiem(tenBai, moTa) {
  const muc = [];
  if (process.stdout.setEncoding) process.stdout.setEncoding('utf8');
  console.log(`Bài ${tenBai} - ${moTa}`);
  return {
    muc(ten, dat, chiTiet) {
      muc.push({ ten, dat: Boolean(dat) });
      const dau = dat ? '  Đạt      ' : '  Chưa đạt ';
      console.log(dau + ten + (!dat && chiTiet ? `\n             ${chiTiet}` : ''));
      return Boolean(dat);
    },
    luuY(chu) {
      console.log('  Lưu ý    ' + chu);
    },
    ketLuan() {
      const dat = muc.filter(m => m.dat).length;
      console.log(`Kết quả: ${dat}/${muc.length} mục đạt`);
      if (dat === muc.length) {
        console.log('Mọi mục đã đạt. Nhớ hoàn thành phần trả lời bằng chữ nếu đề yêu cầu.');
      }
      process.exitCode = dat === muc.length ? 0 : 1;
      return dat === muc.length;
    },
  };
}

function dungLai(chu) {
  console.log(chu);
  process.exit(2);
}

// Đường dẫn tệp bài làm: tham số dòng lệnh nếu có, không thì tệp mặc định của bài.
function tepBaiLam(thuMucBai, macDinh) {
  const thamSo = process.argv[2];
  const tep = thamSo ? path.resolve(thamSo) : path.join(thuMucBai, macDinh);
  if (!fs.existsSync(tep)) dungLai(`Không thấy ${tep}. Chạy lệnh trong thư mục của bài, hoặc ghi đường dẫn tệp sau lệnh.`);
  return tep;
}

function docTep(tep) {
  return chuanDong(fs.readFileSync(tep, 'utf8'));
}

// Tách phần mã nền và phần bài làm theo hai dòng mốc.
function tachMaNen(nguon) {
  const a = nguon.indexOf(MOC_NEN);
  const b = nguon.indexOf(HET_NEN);
  if (a < 0 || b < a) return { coMoc: false, nen: '', baiLam: nguon };
  return { coMoc: true, nen: nguon.slice(a, b + HET_NEN.length), baiLam: nguon.slice(b + HET_NEN.length) };
}

// Bỏ chú thích để quét mã (không bắt nhầm chữ trong chú thích).
function boChuThich(ma) {
  return ma.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

// Nạp tệp bài làm như một module; trả { mod, loi }.
function napModule(tep) {
  try {
    delete require.cache[require.resolve(tep)];
    return { mod: require(tep), loi: null };
  } catch (e) {
    return { mod: null, loi: e };
  }
}

// Gọi hàm, bắt lỗi; trả { kq, loi }.
function goi(ham, ...thamSo) {
  try {
    return { kq: ham(...thamSo), loi: null };
  } catch (e) {
    return { kq: undefined, loi: e };
  }
}

function sao(du) {
  return JSON.parse(JSON.stringify(du));
}

function ids(ds) {
  if (!Array.isArray(ds)) return `(không phải mảng: ${typeof ds})`;
  return ds.map(t => (t && t.id) || '?').join(',');
}

function tenLoi(e) {
  return `${e.name}: ${e.message}`;
}

// Thời điểm theo giờ máy: [năm, tháng (1-12), ngày, giờ, phút]
function luc(moc) {
  return new Date(moc[0], moc[1] - 1, moc[2], moc[3], moc[4]);
}

function nhanLuc(moc) {
  const h = String(moc[3]).padStart(2, '0');
  const m = String(moc[4]).padStart(2, '0');
  return `${h}:${m} ngày ${String(moc[2]).padStart(2, '0')}/${String(moc[1]).padStart(2, '0')}/${moc[0]}`;
}

// Chạy hàm của bài làm trong một tiến trình Node khác, đặt múi giờ bằng biến TZ.
// cacLanGoi: [{ danhSach, moc }] ; trả mảng chuỗi id (hoặc "LỖI: ...").
function goiOMuiGio(tep, tenHam, cacLanGoi, muiGio) {
  const ma = `
    const m = require(${JSON.stringify(tep)});
    const dl = JSON.parse(process.argv[1]);
    const ra = dl.map(g => {
      try {
        const now = new Date(g.moc[0], g.moc[1] - 1, g.moc[2], g.moc[3], g.moc[4]);
        const r = m[${JSON.stringify(tenHam)}](g.danhSach, now);
        return Array.isArray(r) ? r.map(t => t && t.id).join(',') : 'KHÔNG PHẢI MẢNG';
      } catch (e) { return 'LỖI: ' + e.message; }
    });
    process.stdout.write(JSON.stringify(ra));`;
  const r = spawnSync(process.execPath, ['-e', ma, JSON.stringify(cacLanGoi)], {
    env: muiGio ? { ...process.env, TZ: muiGio } : process.env, encoding: 'utf8', timeout: 20000,
  });
  try {
    return JSON.parse(r.stdout);
  } catch (e) {
    return cacLanGoi.map(() => 'LỖI: không chạy được ' + (r.stderr || '').split('\n')[0]);
  }
}

// Chạy một lệnh (git, npm, node) trong thư mục cho trước.
function chay(lenh, thuMuc) {
  const r = spawnSync(lenh, { cwd: thuMuc, shell: true, encoding: 'utf8', timeout: 120000,
    env: { ...process.env, GIT_PAGER: 'cat', LC_ALL: 'C.UTF-8', NO_COLOR: '1', FORCE_COLOR: '0' } });
  return { ma: r.status, ra: (r.stdout || '') + (r.stderr || ''), out: r.stdout || '' };
}

// Đọc ba con số tests, pass, fail từ đầu ra của node --test (dạng TAP "# tests 4" hoặc dạng spec "ℹ tests 4").
function demTest(ra) {
  const so = ten => {
    const m = ra.match(new RegExp(`^\\s*(?:#|ℹ)\\s*${ten}\\s+(\\d+)`, 'm'));
    return m ? Number(m[1]) : null;
  };
  return { tests: so('tests'), pass: so('pass'), fail: so('fail') };
}

function chayTest(thuMuc) {
  const r = chay('npm test', thuMuc);
  return { ...demTest(r.ra), ma: r.ma, ra: r.ra };
}

function laRepo(thuMuc) {
  return fs.existsSync(thuMuc) && chay('git rev-parse --is-inside-work-tree', thuMuc).out.trim() === 'true'
    && path.resolve(chay('git rev-parse --show-toplevel', thuMuc).out.trim()).toLowerCase() === path.resolve(thuMuc).toLowerCase();
}

// Dấu vân tay của mã nền dùng chung (danh sách T1-T8, todayLocal, overdue).
const BAM_MA_NEN = '826e79feaf94f983';

// Múi giờ dùng để thử: máy đang chạy, giờ Việt Nam, giờ UTC, giờ New York.
const CAC_MUI_GIO = ['', 'Asia/Ho_Chi_Minh', 'UTC', 'America/New_York'];

function kiemMaNen(k, nguon) {
  const t = tachMaNen(nguon);
  return k.muc('Mã nền còn nguyên (danh sách việc, todayLocal, overdue)', t.coMoc && bam(t.nen) === BAM_MA_NEN,
    t.coMoc ? 'Phần giữa hai dòng mốc "Mã nền" đã bị sửa. Lấy lại từ tệp khởi đầu.' : 'Không thấy hai dòng mốc "Mã nền".');
}

// Mỗi ca: { moc: [năm, tháng, ngày, giờ, phút], mong: 'T1,T2', danhSach (tùy chọn) }.
// Một ca đạt khi kết quả đúng ở mọi múi giờ thử.
function kiemTheoLuc(k, tep, tenHam, danhSach, cacCa) {
  const lanGoi = cacCa.map(c => ({ danhSach: c.danhSach || danhSach, moc: c.moc }));
  const theoMui = CAC_MUI_GIO.map(tz => ({ tz, ra: goiOMuiGio(tep, tenHam, lanGoi, tz) }));
  cacCa.forEach((c, i) => {
    const sai = theoMui.filter(x => x.ra[i] !== c.mong);
    const ten = `Lúc ${nhanLuc(c.moc)}${c.ghiChu ? ` (${c.ghiChu})` : ''}: mong đợi ${c.mong || '(không có việc nào)'}`;
    const chiTiet = sai.map(x => `${x.tz || 'giờ của máy'}: thực tế ${x.ra[i] || '(không có việc nào)'}`).join('; ');
    k.muc(ten, sai.length === 0, chiTiet);
  });
}

function kiemKhongDungUTC(k, nguon) {
  const ma = boChuThich(tachMaNen(nguon).baiLam);
  const thay = ma.match(/toISOString|toJSON|getUTC\w*|toUTCString/);
  return k.muc('Phần bài làm không lấy ngày theo giờ UTC', !thay,
    thay ? `Còn dùng ${thay[0]}: ngày theo UTC chậm hơn giờ Việt Nam 7 tiếng.` : '');
}

module.exports = {
  BAM_MA_NEN, CAC_MUI_GIO, kiemMaNen, kiemTheoLuc, kiemKhongDungUTC,
  MOC_NEN, HET_NEN, bam, chuanDong, taoBaiKiem, dungLai, tepBaiLam, docTep, tachMaNen, boChuThich,
  napModule, goi, sao, ids, tenLoi, luc, nhanLuc, goiOMuiGio, chay, demTest, chayTest, laRepo,
};
