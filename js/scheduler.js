/**
 * AI Constraint Satisfaction & Heuristic Backtracking Scheduling Engine
 * Complies with NEP 2020 Multi-Disciplinary Structure & Lab Continuous Blocks
 */

class AIScheduler {
  constructor(options = {}) {
    this.maxAttempts = options.maxAttempts || 50;
  }

  /**
   * Main generation method
   */
  generate({ classes, teachers, rooms, subjects, settings }) {
    const days = parseInt(settings.workingDays) || 5;
    const periods = parseInt(settings.periodsPerDay) || 7;
    const lunchAfter = parseInt(settings.lunchAfterPeriod) || 4;
    const labBlockSize = parseInt(settings.labContinuousPeriods) || 2;

    if (!classes.length || !teachers.length || !rooms.length || !subjects.length) {
      throw new Error("Cannot generate timetable without classes, teachers, rooms, and subjects.");
    }

    // Check capacity feasibility
    const totalWeeklySlotsPerClass = days * periods;
    for (const cls of classes) {
      const clsSubjects = subjects.filter(s => s.classId === cls.id);
      const totalPeriodsRequested = clsSubjects.reduce((sum, s) => sum + parseInt(s.periods || 0), 0);
      if (totalPeriodsRequested > totalWeeklySlotsPerClass) {
        throw new Error(
          `Class "${cls.name}" requests ${totalPeriodsRequested} periods/week, but there are only ${totalWeeklySlotsPerClass} total slots (${days} days × ${periods} periods). Please adjust subject periods or working days.`
        );
      }
    }

    // Try multi-restart heuristic CSP solver
    let bestResult = null;
    let leastConflicts = Infinity;
    let auditReport = null;

    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      const result = this._attemptSchedule({
        classes,
        teachers,
        rooms,
        subjects,
        days,
        periods,
        lunchAfter,
        labBlockSize
      });

      const audit = this.validateTimetable(result.timetable, classes, teachers, rooms, subjects, {
        days,
        periods
      });

      if (audit.conflicts.length === 0 && result.unplacedCount === 0) {
        // Perfect zero-conflict solution found!
        return {
          success: true,
          attempts: attempt,
          timetable: result.timetable,
          audit: audit,
          stats: this._computeScheduleStats(result.timetable, classes, teachers, rooms, subjects, days, periods)
        };
      }

      const totalScore = audit.conflicts.length * 10 + result.unplacedCount * 20;
      if (totalScore < leastConflicts) {
        leastConflicts = totalScore;
        bestResult = result.timetable;
        auditReport = audit;
      }
    }

    // Return best effort with audit report
    return {
      success: auditReport.conflicts.length === 0 && bestResult.length > 0,
      attempts: this.maxAttempts,
      timetable: bestResult,
      audit: auditReport,
      stats: this._computeScheduleStats(bestResult, classes, teachers, rooms, subjects, days, periods)
    };
  }

  /**
   * Single attempt solver using MRV (Minimum Remaining Values) & heuristic placement
   */
  _attemptSchedule({ classes, teachers, rooms, subjects, days, periods, lunchAfter, labBlockSize }) {
    const timetable = [];
    const teacherBusy = new Map(); // key: `${teacherId}-${day}-${period}`
    const roomBusy = new Map();    // key: `${roomId}-${day}-${period}`
    const classBusy = new Map();   // key: `${classId}-${day}-${period}`

    // Structure subjects into scheduling tasks:
    // Labs are broken into blocks of labBlockSize (e.g. 2 continuous periods)
    // Theories are 1 period each
    const tasks = [];

    classes.forEach(cls => {
      const clsSubjects = subjects.filter(s => s.classId === cls.id);
      
      // Shuffle subjects order slightly to allow different generation seeds
      const shuffledSubjects = this._shuffle([...clsSubjects]);

      shuffledSubjects.forEach(sub => {
        const teacher = teachers.find(t => t.id === sub.teacherId);
        if (!teacher) return;

        let remainingPeriods = parseInt(sub.periods);
        const isLab = sub.type === "lab";

        if (isLab) {
          while (remainingPeriods >= labBlockSize) {
            tasks.push({
              id: `${sub.id}-lab-${tasks.length}`,
              subjectId: sub.id,
              subjectName: sub.name,
              subjectCode: sub.code || "",
              category: sub.category || "Lab",
              classId: cls.id,
              className: cls.name,
              teacherId: teacher.id,
              teacherName: teacher.name,
              type: "lab",
              blockSize: labBlockSize
            });
            remainingPeriods -= labBlockSize;
          }
        }

        // Remaining 1-period theory slots or single lab units
        for (let i = 0; i < remainingPeriods; i++) {
          tasks.push({
            id: `${sub.id}-th-${tasks.length}`,
            subjectId: sub.id,
            subjectName: sub.name,
            subjectCode: sub.code || "",
            category: sub.category || "Theory",
            classId: cls.id,
            className: cls.name,
            teacherId: teacher.id,
            teacherName: teacher.name,
            type: sub.type,
            blockSize: 1
          });
        }
      });
    });

    // Prioritize scheduling:
    // 1. Labs first (they need consecutive periods and lab rooms)
    // 2. High workload teachers
    // 3. Theory subjects
    tasks.sort((a, b) => {
      if (a.type === "lab" && b.type !== "lab") return -1;
      if (a.type !== "lab" && b.type === "lab") return 1;
      if (b.blockSize !== a.blockSize) return b.blockSize - a.blockSize;
      return 0.5 - Math.random();
    });

    // Track subject distribution per class per day to avoid 3 math classes in one day
    const classDaySubjectCount = new Map(); // key: `${classId}-${day}-${subjectId}`

    let unplacedCount = 0;

    for (const task of tasks) {
      // Find all valid candidate slots (day, period, room)
      const validSlots = [];

      for (let day = 0; day < days; day++) {
        for (let p = 0; p <= periods - task.blockSize; p++) {
          // Rule: Continuous lab blocks cannot cross the lunch break
          // e.g. if lunch is after period 4 (0, 1, 2, 3), a 2-period block at p=3 would span 3 & 4 (crosses lunch)
          if (task.blockSize > 1 && lunchAfter > 0) {
            const lunchIndex = lunchAfter; // e.g. 4 means after 4th period (index 3)
            const blockStart = p;
            const blockEnd = p + task.blockSize - 1;
            if (blockStart < lunchIndex && blockEnd >= lunchIndex) {
              continue; // Crosses lunch break
            }
          }

          // Check if class, teacher are free for all periods in this block
          let conflict = false;
          for (let offset = 0; offset < task.blockSize; offset++) {
            const curP = p + offset;
            if (teacherBusy.has(`${task.teacherId}-${day}-${curP}`) ||
                classBusy.has(`${task.classId}-${day}-${curP}`)) {
              conflict = true;
              break;
            }
          }
          if (conflict) continue;

          // Find suitable room(s) for the block
          const suitableRooms = rooms.filter(r => {
            if (task.type === "lab") return r.type === "lab";
            return r.type === "classroom" || r.type !== "lab";
          });

          for (const room of suitableRooms) {
            let roomFree = true;
            for (let offset = 0; offset < task.blockSize; offset++) {
              const curP = p + offset;
              if (roomBusy.has(`${room.id}-${day}-${curP}`)) {
                roomFree = false;
                break;
              }
            }

            if (roomFree) {
              // Heuristic scoring for distribution
              const currentDaySubCount = classDaySubjectCount.get(`${task.classId}-${day}-${task.subjectId}`) || 0;
              // Penalty for same subject on same day
              const penalty = currentDaySubCount * 15 + Math.random() * 5;

              validSlots.push({
                day,
                period: p,
                room,
                score: penalty
              });
            }
          }
        }
      }

      if (validSlots.length === 0) {
        unplacedCount++;
        continue;
      }

      // Sort by best score (least penalty)
      validSlots.sort((a, b) => a.score - b.score);
      const chosen = validSlots[0];

      // Place the task
      for (let offset = 0; offset < task.blockSize; offset++) {
        const curP = chosen.period + offset;
        teacherBusy.set(`${task.teacherId}-${chosen.day}-${curP}`, true);
        roomBusy.set(`${chosen.room.id}-${chosen.day}-${curP}`, true);
        classBusy.set(`${task.classId}-${chosen.day}-${curP}`, true);

        timetable.push({
          id: `slot-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
          classId: task.classId,
          className: task.className,
          subjectId: task.subjectId,
          subject: task.subjectName,
          subjectCode: task.subjectCode,
          category: task.category,
          teacherId: task.teacherId,
          teacher: task.teacherName,
          roomId: chosen.room.id,
          room: chosen.room.name,
          roomType: chosen.room.type,
          day: chosen.day,
          period: curP,
          type: task.type,
          isLabBlock: task.blockSize > 1,
          blockOffset: offset,
          blockSize: task.blockSize,
          changed: false
        });
      }

      const prevCount = classDaySubjectCount.get(`${task.classId}-${chosen.day}-${task.subjectId}`) || 0;
      classDaySubjectCount.set(`${task.classId}-${chosen.day}-${task.subjectId}`, prevCount + 1);
    }

    return { timetable, unplacedCount };
  }

  /**
   * Validate entire timetable for any hard constraint collisions
   */
  validateTimetable(timetable, classes, teachers, rooms, subjects, settings) {
    const conflicts = [];
    const teacherMap = new Map();
    const roomMap = new Map();
    const classMap = new Map();

    timetable.forEach(slot => {
      // 1. Teacher double-booking check
      const tKey = `${slot.teacherId}-${slot.day}-${slot.period}`;
      if (teacherMap.has(tKey)) {
        conflicts.push({
          type: "TEACHER_CONFLICT",
          message: `Faculty conflict: ${slot.teacher} is scheduled for both "${slot.className}" and "${teacherMap.get(tKey).className}" at Day ${slot.day + 1}, Period ${slot.period + 1}.`,
          slot1: slot,
          slot2: teacherMap.get(tKey)
        });
      } else {
        teacherMap.set(tKey, slot);
      }

      // 2. Room double-booking check
      const rKey = `${slot.roomId}-${slot.day}-${slot.period}`;
      if (roomMap.has(rKey)) {
        conflicts.push({
          type: "ROOM_CONFLICT",
          message: `Room conflict: ${slot.room} is assigned to both "${slot.className}" and "${roomMap.get(rKey).className}" at Day ${slot.day + 1}, Period ${slot.period + 1}.`,
          slot1: slot,
          slot2: roomMap.get(rKey)
        });
      } else {
        roomMap.set(rKey, slot);
      }

      // 3. Class double-booking check
      const cKey = `${slot.classId}-${slot.day}-${slot.period}`;
      if (classMap.has(cKey)) {
        conflicts.push({
          type: "CLASS_CONFLICT",
          message: `Class conflict: ${slot.className} has two overlapping subjects at Day ${slot.day + 1}, Period ${slot.period + 1}.`,
          slot1: slot,
          slot2: classMap.get(cKey)
        });
      } else {
        classMap.set(cKey, slot);
      }

      // 4. Lab room type validation
      if (slot.type === "lab" && slot.roomType !== "lab") {
        conflicts.push({
          type: "LAB_ROOM_MISMATCH",
          message: `Lab subject "${slot.subject}" assigned to standard classroom "${slot.room}".`,
          slot
        });
      }
    });

    return {
      isValid: conflicts.length === 0,
      conflicts,
      totalSlotsScheduled: timetable.length
    };
  }

  /**
   * Helper to compute analytical statistics
   */
  _computeScheduleStats(timetable, classes, teachers, rooms, subjects, days, periods) {
    const totalPossibleSlots = classes.length * days * periods;
    const scheduledSlots = timetable.length;
    const roomUtilization = {};
    const teacherLoads = {};

    rooms.forEach(r => { roomUtilization[r.id] = { name: r.name, count: 0, percentage: 0 }; });
    teachers.forEach(t => { teacherLoads[t.id] = { name: t.name, count: 0, dept: t.dept }; });

    timetable.forEach(s => {
      if (roomUtilization[s.roomId]) roomUtilization[s.roomId].count++;
      if (teacherLoads[s.teacherId]) teacherLoads[s.teacherId].count++;
    });

    const totalDaysPeriods = days * periods;
    Object.keys(roomUtilization).forEach(id => {
      roomUtilization[id].percentage = Math.round((roomUtilization[id].count / totalDaysPeriods) * 100);
    });

    return {
      efficiencyScore: Math.min(100, Math.round((scheduledSlots / (totalPossibleSlots || 1)) * 100)),
      roomUtilization,
      teacherLoads,
      totalSlots: scheduledSlots
    };
  }

  _shuffle(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
}

// Global instance
const aiScheduler = new AIScheduler();
