/* Try-out copy: made-up cases, no account, nothing leaves the page. Build: python3 build.py OUTDIR src/config.demo.js */
const CLOUD = { apiKey: '', projectId: '', demo() {
  const day = n => addDays(today(), n), track = (from, ...done) => ({ timeline: timelineFrom(day(from)), done: Object.fromEntries(done.map(k => [k, true])) });
  const imp = (num, quad, tooth, system, width, length, abutmentLocation) => ({ num, quad, tooth, system, width, length, abutmentLocation });
  const ev = (id, kind, title, n, start, end, more) => ({ id, kind, title, date: day(n), start, end, ...more });
  return {
    nextImplantNum: 13,
    cases: [
      { id: 'd1', patientName: 'مريض تجريبي 1', clinicName: 'عيادة بنها', ...track(-30, 'placement', 'fu1'), notes: 'ملاحظة قديمة كانت مكتوبة على الحالة كلها', implants: [imp(1, 'lr', 6, 'Osstem TSIII', '4.5', '10', 'معايا'), imp(2, 'll', 6, 'Osstem TSIII', '4.5', '10', 'في العيادة')] },
      { id: 'd2', patientName: 'مريض تجريبي 2', clinicName: 'عيادة فيصل', ...track(-93, 'placement', 'fu1', 'fu2', 'fu3'), implants: [imp(3, 'ur', 5, 'Dentium SuperLine', '4.0', '10', 'في المعمل')] },
      { id: 'd3', patientName: 'مريض تجريبي 3', clinicName: 'عيادة بنها', ...track(-12, 'placement'), implants: [imp(4, 'ul', 4, 'Straumann BLX', '3.75', '10', 'لم يصل')] }

      ,{ id: 'd4', patientName: 'مريض تجريبي 4', patientPhone: '01000000000', clinicName: 'عيادة فيصل', ...track(-130, 'placement', 'fu1', 'fu2', 'fu3', 'healing', 'impression', 'crown'), implants: [imp(5, 'll', 7, 'Osstem TSIII', '4.5', '10', 'في العيادة')] },
      { id: 'd5', patientName: 'مريض تجريبي 5', clinicName: 'عيادة بنها', ...track(-60, 'placement', 'fu1', 'fu2'), implants: [imp(6, 'ul', 1, 'Straumann BLX', '3.75', '10', 'في العيادة'), imp(7, 'ur', 1, 'Straumann BLX', '3.75', '10', 'في العيادة')] },
      { id: 'd6', patientName: 'مريض تجريبي 6', clinicName: 'عيادة فيصل', ...track(-104, 'placement', 'fu1', 'fu2', 'fu3', 'healing'), implants: [imp(8, 'lr', 4, 'Dentium SuperLine', '4.0', '10', 'في المعمل')] },
      { id: 'd7', patientName: 'مريض تجريبي 7', clinicName: 'عيادة بنها', ...track(-16, 'placement'), implants: [imp(9, 'ul', 6, 'Osstem TSIII', '5.0', '11.5', 'لم يصل')] },
      { id: 'd8', patientName: 'مريض تجريبي 8', clinicName: 'عيادة بنها', ...track(-150, 'placement', 'fu1', 'fu2', 'fu3', 'healing', 'impression', 'crown'), implants: [imp(10, 'ur', 6, 'Osstem TSIII', '4.5', '10', 'في العيادة'), imp(11, 'ur', 7, 'Osstem TSIII', '4.5', '10', 'في العيادة')] },
      { id: 'd9', patientName: 'مريض تجريبي 9', clinicName: 'عيادة فيصل', ...track(-1, 'placement'), implants: [imp(12, 'll', 5, 'Dentium SuperLine', '3.6', '10', 'معايا')] }
    ],
    week: [[{ from: '12:00', to: '22:00' }], [{ from: '10:00', to: '14:00' }, { from: '18:00', to: '22:00' }], [{ from: '12:00', to: '22:00' }], [{ from: '10:00', to: '14:00' }, { from: '18:00', to: '22:00' }], [{ from: '12:00', to: '22:00' }], [], [{ from: '12:00', to: '22:00' }]],
    notes: { d2: { ur5: 'الثبات كويس، ومستنيين المعمل' }, d3: { ul4: 'اتعمل Bone graft مع الوضع' } },
    timing: { d2: { ur5: 'delayed' }, d3: { ul4: 'immediate' } },
    events: [
      ev('e1', 'implant', 'مريض تجريبي 4', 0, '18:00', '19:30', { clinicName: 'عيادة بنها' }),
      ev('e2', 'implant', 'مريض تجريبي 5', 1, '13:00', '14:00', { clinicName: 'عيادة فيصل' }),
      ev('e3', 'busy', 'مشوار شخصي', 1, '16:00', '18:00'),
      ev('e4', 'busy', 'شغل ثابت', 2, '10:00', '15:00', { repeat: true }),
      ev('e5', 'busy', 'سفر', 4, '', '', { allDay: true })
    ]
  };
} };
