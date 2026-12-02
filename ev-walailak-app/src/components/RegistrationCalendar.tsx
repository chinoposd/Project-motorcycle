import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, FileCheck2 } from 'lucide-react';
import { supabase } from '../auth/supabaseClient';
import './registration-calendar.css';

const thaiDate = (date: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', ...options }).format(date);
const dateKey = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const demoSlots = ['09:00–10:00', '10:30–11:30', '13:00–14:00', '14:30–15:30'];
const weekdays = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
type Slot = { id: string; starts_at: string; ends_at: string; location: string; capacity: number; remaining: number };
type Booking = { id: string; slot_id: string; starts_at: string; ends_at: string; location: string };
const timeRange = (s: Slot | Booking) => `${thaiDate(new Date(s.starts_at), {hour:'2-digit',minute:'2-digit'})}–${thaiDate(new Date(s.ends_at), {hour:'2-digit',minute:'2-digit'})}`;

export default function RegistrationCalendar({ authSource = 'demo' }: { authSource?: 'demo' | 'supabase' }) {
  const real = authSource === 'supabase';
  const [serverSlots, setServerSlots] = useState<Slot[]>([]);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [showBooking, setShowBooking] = useState(false);
  const [loading, setLoading] = useState(real);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!real) return;
    if (!supabase) { setError('ยังไม่ได้เชื่อมต่อระบบนัดหมาย กรุณาติดต่อผู้ดูแล'); setLoading(false); return; }
    let active = true;
    setLoading(true);
    Promise.all([supabase.rpc('registration_slots_list'), supabase.rpc('registration_my_booking')]).then(([a,b]) => {
      if (!active) return;
      if (a.error || b.error) { setError('ไม่สามารถโหลดรอบลงทะเบียนได้ กรุณาลองใหม่'); setServerSlots([]); }
      else { setError(''); setServerSlots((a.data ?? []) as Slot[]); setBooking((b.data ?? null) as Booking | null); }
      setLoading(false);
    });
    return () => { active = false; };
  }, [real, revision]);
  useEffect(() => { if (!real) return; const timer = window.setInterval(() => setRevision(n => n + 1), 30000); return () => window.clearInterval(timer); }, [real]);
  async function book() {
    if (!supabase || !slot || busy) return;
    setBusy(true); const result = await supabase.rpc('registration_book', { p_slot_id: slot }); setBusy(false);
    if (result.error) { setError(result.error.message); setRevision(n => n + 1); } else { setError(''); setSlot(null); setShowBooking(true); setRevision(n => n + 1); }
  }
  async function cancel() {
    if (!supabase || !booking || busy || !window.confirm('ยืนยันยกเลิกนัดลงทะเบียนนี้?')) return;
    setBusy(true); const result = await supabase.rpc('registration_cancel', { p_id: booking.id }); setBusy(false);
    if (result.error) setError(result.error.message); else { setError(''); setRevision(n => n + 1); }
  }
  const today = dateKey(new Date());
  const [year, month] = today.split('-').map(Number);
  const [view, setView] = useState({ year, month: month - 1 });
  const [selected, setSelected] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [appointment, setAppointment] = useState<{ date: string; slot: string } | null>(null);
  const days = useMemo(() => {
    const first = new Date(Date.UTC(view.year, view.month, 1, 12));
    const count = new Date(Date.UTC(view.year, view.month + 1, 0, 12)).getUTCDate();
    return [...Array(first.getUTCDay()).fill(null), ...Array.from({ length: count }, (_, index) => new Date(Date.UTC(view.year, view.month, index + 1, 12)))];
  }, [view]);
  const shiftMonth = (offset: number) => { const d = new Date(Date.UTC(view.year, view.month + offset, 1)); setView({ year: d.getUTCFullYear(), month: d.getUTCMonth() }); setSelected(null); setSlot(null); };
  const monthName = thaiDate(new Date(Date.UTC(view.year, view.month, 1, 12)), { month: 'long', year: 'numeric' });
  const selectedDate = selected ? new Date(`${selected}T12:00:00+07:00`) : null;
  return <section className="reg-calendar" aria-labelledby="registration-title">
    <div className="reg-heading"><div><span className="reg-kicker"><CalendarDays size={15} /> นัดลงทะเบียน</span><h2 id="registration-title">เลือกวันลงทะเบียนใช้งาน</h2><p>เลือกวันและรอบเวลาเพื่อนำเอกสารมายืนยันตัวตนและลงทะเบียนบัตร NFC</p></div><span className="reg-demo">{real ? 'นัดลงทะเบียน' : 'ตัวอย่างการทำงาน'}</span></div>
    <div className="reg-notice">{real ? 'วันและรอบที่แสดงเป็นรอบที่ผู้ดูแลเปิดรับ · ปฏิทินนี้ใช้สำหรับนัดลงทะเบียน ไม่ใช่จองรถ' : 'ปฏิทินใช้วันที่จริง · วันเปิดรับ รอบเวลา และจำนวนคิวเป็นข้อมูลจำลอง ยังไม่ได้ส่งนัดหมายถึงทีมงาน'}</div>
    {error && <p className="ops-warning" role="alert">{error} <button type="button" onClick={() => setRevision(n => n + 1)}>ลองใหม่</button></p>}
    {booking && <div className="reg-notice">นัดหมายของคุณ: {thaiDate(new Date(booking.starts_at), { day:'numeric',month:'long',year:'numeric' })} เวลา {timeRange(booking)} น. · {booking.location} <button type="button" onClick={() => setShowBooking(true)}>ดูรายละเอียด</button> <button type="button" disabled={busy} onClick={() => void cancel()}>ยกเลิกนัดหมาย</button></div>}
    <div className="reg-layout"><div className="reg-month"><div className="reg-month-header"><button type="button" aria-label="เดือนก่อนหน้า" onClick={() => shiftMonth(-1)}><ChevronLeft size={19}/></button><h3>{monthName}</h3><button type="button" aria-label="เดือนถัดไป" onClick={() => shiftMonth(1)}><ChevronRight size={19}/></button></div>
      <div className="reg-grid">{weekdays.map(day => <span className="reg-weekday" key={day}>{day}</span>)}{days.map((date, index) => { if (!date) return <span key={`empty-${index}`} />; const key = dateKey(date); const weekday = date.getUTCDay(); const daySlots = serverSlots.filter(s => dateKey(new Date(s.starts_at)) === key); const open = real ? daySlots.length > 0 : key >= today && weekday > 0 && weekday < 6; const full = real ? open && daySlots.every(s => s.remaining <= 0) : open && date.getUTCDate() % 7 === 0; return <button key={key} type="button" className={`reg-day ${open ? (full ? 'full' : 'available') : 'closed'} ${selected === key ? 'selected' : ''}`} disabled={!open || full || loading} aria-label={`${thaiDate(date, { day: 'numeric', month: 'long', year: 'numeric' })} ${!open ? 'ไม่เปิดรับ' : full ? 'คิวเต็ม' : 'คิวว่าง'}`} aria-pressed={selected === key} onClick={() => { setSelected(key); setSlot(null); }}>{date.getUTCDate()}</button>; })}</div>
      <div className="reg-legend"><span><i className="available"/>คิวว่าง</span><span><i className="full"/>คิวเต็ม</span><span><i className="closed"/>ไม่เปิดรับ / ผ่านแล้ว</span></div></div>
      <div className="reg-details"><h3><Clock size={18}/> รอบลงทะเบียน</h3>{selectedDate ? <><p className="reg-selected">{thaiDate(selectedDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p><div className="reg-slots">{real ? serverSlots.filter(s => dateKey(new Date(s.starts_at)) === selected).map(s => <button key={s.id} type="button" disabled={s.remaining <= 0} className={slot === s.id ? 'selected' : ''} aria-pressed={slot === s.id} onClick={() => setSlot(s.id)}>{timeRange(s)} น. · {s.remaining > 0 ? `เหลือ ${s.remaining} ที่` : 'เต็ม'}</button>) : demoSlots.map(time => <button key={time} type="button" className={slot === time ? 'selected' : ''} aria-pressed={slot === time} onClick={() => setSlot(time)}>{time} น.</button>)}</div><p className="reg-hint">{real ? (serverSlots.find(s => s.id === slot)?.location ?? 'เลือกเวลาเพื่อดูสถานที่') : 'ตัวอย่าง: รอบละ 5 คน · ผู้ที่มาก่อนลงทะเบียนก่อน'}</p><button className="reg-confirm" type="button" disabled={!slot || busy || !!booking} onClick={() => { if (real) void book(); else if (selected && slot) setAppointment({ date: selected, slot }); }}>{real ? (booking ? 'คุณมีนัดหมายแล้ว' : 'ยืนยันนัดลงทะเบียน') : 'ดูรายละเอียดนัดหมาย'}</button></> : <div className="reg-placeholder">{loading ? 'กำลังโหลดรอบลงทะเบียน' : 'เลือกวันที่สีเขียวเพื่อดูรอบเวลา'}</div>}
      <div className="reg-documents"><h4><FileCheck2 size={17}/> สิ่งที่ต้องเตรียม</h4><p>บัตรประชาชน · ใบอนุญาตขับขี่รถจักรยานยนต์ · บัตร NFC ที่รองรับ (หากมี)</p><p>ปฏิทินนี้ใช้สำหรับนัดลงทะเบียน ไม่ใช่การจองรถล่วงหน้า</p></div></div></div>
    {(appointment || (showBooking && booking)) && <div className="reg-overlay" onClick={() => { setAppointment(null); setShowBooking(false); }}><div className="reg-dialog" role="dialog" aria-modal="true" aria-labelledby="reg-dialog-title" onClick={e => e.stopPropagation()}><span className="reg-kicker">{appointment ? 'ตัวอย่างนัดหมาย' : 'นัดหมายของคุณ'}</span><h3 id="reg-dialog-title">รายละเอียดการลงทะเบียน</h3>{appointment ? <p><strong>{thaiDate(new Date(`${appointment.date}T12:00:00+07:00`), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong><br/>เวลา {appointment.slot} น.</p> : booking && <p><strong>{thaiDate(new Date(booking.starts_at), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong><br/>เวลา {timeRange(booking)} น.<br/>สถานที่ {booking.location}</p>}<p>กรุณานำบัตรประชาชน ใบอนุญาตขับขี่รถจักรยานยนต์ และบัตร NFC ที่รองรับหากมี มาพบทีมงาน ณ จุดลงทะเบียน ผู้ที่มาก่อนจะได้ลงทะเบียนก่อน</p>{appointment && <p className="reg-notice">นี่เป็นเพียงตัวอย่าง ยังไม่ได้บันทึกหรือยืนยันคิวจริง</p>}<button className="reg-confirm" type="button" onClick={() => { setAppointment(null); setShowBooking(false); }}>ปิด</button></div></div>}
  </section>;
}
