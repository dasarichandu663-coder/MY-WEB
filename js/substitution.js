/**
 * Smart Absence & Proxy Substitution Engine
 * Automatically analyzes faculty availability, balances workload, and generates proxy assignments
 */

class SubstitutionEngine {
  constructor() {
    this.substitutionHistory = [];
  }

  /**
   * Evaluate affected slots for an absent teacher on a given day/date
   */
  findSubstitutesForAbsentTeacher({ absentTeacherId, date, dayIndex, timetable, teachers, rooms, subjects, settings }) {
    const absentTeacher = teachers.find(t => t.id === absentTeacherId);
    if (!absentTeacher) {
      throw new Error("Teacher not found.");
    }

    // Filter affected slots
    // If dayIndex is specified (0 to days-1), check slots on that day, otherwise all slots for that teacher
    const affectedSlots = timetable.filter(s => {
      if (s.teacherId !== absentTeacherId) return false;
      if (dayIndex !== undefined && dayIndex !== null && s.day !== dayIndex) return false;
      return true;
    });

    if (affectedSlots.length === 0) {
      return {
        absentTeacher,
        affectedSlots: [],
        rescheduledCount: 0,
        substitutions: [],
        emails: []
      };
    }

    const substitutions = [];
    const emails = [];

    // Evaluate proxy candidates for each affected slot
    affectedSlots.forEach(slot => {
      const candidates = this.rankSubstituteCandidates(slot, absentTeacher, {
        timetable,
        teachers,
        subjects
      });

      if (candidates.length > 0) {
        const topCandidate = candidates[0]; // best recommended substitute
        substitutions.push({
          slotId: slot.id,
          slot: { ...slot },
          originalTeacher: absentTeacher,
          recommendedProxy: topCandidate.teacher,
          matchScore: topCandidate.score,
          matchReasons: topCandidate.reasons,
          availableCandidates: candidates
        });

        // Prepare email notification template
        emails.push(this.generateEmailNotification({
          proxyTeacher: topCandidate.teacher,
          absentTeacher,
          slot,
          date
        }));
      } else {
        // No substitute found for this slot
        substitutions.push({
          slotId: slot.id,
          slot: { ...slot },
          originalTeacher: absentTeacher,
          recommendedProxy: null,
          matchScore: 0,
          matchReasons: ["No available faculty without schedule conflict during this period."],
          availableCandidates: []
        });
      }
    });

    return {
      absentTeacher,
      date,
      affectedSlots,
      substitutions,
      emails
    };
  }

  /**
   * Rank all free teachers during slot's day & period
   */
  rankSubstituteCandidates(slot, absentTeacher, { timetable, teachers, subjects }) {
    const day = slot.day;
    const period = slot.period;

    // 1. Teachers busy at this slot
    const busyTeacherIds = new Set(
      timetable
        .filter(t => t.day === day && t.period === period && t.id !== slot.id)
        .map(t => t.teacherId)
    );

    const candidates = [];

    teachers.forEach(teacher => {
      // Ignore absent teacher or already busy teacher
      if (teacher.id === absentTeacher.id) return;
      if (teacher.absent) return;
      if (busyTeacherIds.has(teacher.id)) return;

      // Scoring criteria
      let score = 100;
      const reasons = [];

      // Same department bonus
      if (teacher.dept && absentTeacher.dept && teacher.dept.toLowerCase() === absentTeacher.dept.toLowerCase()) {
        score += 50;
        reasons.push(`Same Department (${teacher.dept})`);
      }

      // Teaches the same subject or same class bonus
      const teachesSameSubject = subjects.some(
        s => s.teacherId === teacher.id && s.name.toLowerCase() === slot.subject.toLowerCase()
      );
      if (teachesSameSubject) {
        score += 40;
        reasons.push("Teaches same subject curriculum");
      }

      const teachesSameClass = subjects.some(
        s => s.teacherId === teacher.id && s.classId === slot.classId
      );
      if (teachesSameClass) {
        score += 20;
        reasons.push("Already teaches this class section");
      }

      // Workload balancing: calculate how many periods this teacher has on this day
      const currentDayLoad = timetable.filter(
        t => t.teacherId === teacher.id && t.day === day
      ).length;

      if (currentDayLoad <= 2) {
        score += 25;
        reasons.push(`Low daily load (${currentDayLoad} periods)`);
      } else if (currentDayLoad >= 4) {
        score -= 20;
        reasons.push(`High daily load (${currentDayLoad} periods)`);
      }

      candidates.push({
        teacher,
        score,
        currentDayLoad,
        reasons
      });
    });

    // Sort descending by score
    candidates.sort((a, b) => b.score - a.score);
    return candidates;
  }

  /**
   * Apply substitutions to the current timetable
   */
  applySubstitutions(timetable, substitutionPlan) {
    const changes = [];

    substitutionPlan.substitutions.forEach(plan => {
      if (!plan.recommendedProxy) return;

      const targetSlot = timetable.find(s => s.id === plan.slotId);
      if (targetSlot) {
        const oldTeacherName = targetSlot.teacher;
        const oldTeacherId = targetSlot.teacherId;

        targetSlot.teacher = plan.recommendedProxy.name;
        targetSlot.teacherId = plan.recommendedProxy.id;
        targetSlot.originalTeacher = oldTeacherName;
        targetSlot.originalTeacherId = oldTeacherId;
        targetSlot.changed = true;
        targetSlot.substitutionReason = `Proxy for ${oldTeacherName} (${plan.matchReasons.join(", ")})`;

        changes.push({
          timestamp: new Date().toISOString(),
          className: targetSlot.className,
          subject: targetSlot.subject,
          day: targetSlot.day,
          period: targetSlot.period,
          room: targetSlot.room,
          oldTeacher: oldTeacherName,
          newTeacher: plan.recommendedProxy.name,
          date: substitutionPlan.date
        });
      }
    });

    return changes;
  }

  /**
   * Generate clean official email notification template
   */
  generateEmailNotification({ proxyTeacher, absentTeacher, slot, date }) {
    const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const dayName = dayNames[slot.day] || `Day ${slot.day + 1}`;

    const subject = `[Urgent Proxy Assignment] Class Coverage for ${slot.className} - ${dayName} (${date})`;
    const body = `Dear ${proxyTeacher.name},

You have been assigned as proxy faculty for the following scheduled session due to faculty leave:

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📋 PROXY CLASS DETAILS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
• Date & Day     : ${date} (${dayName})
• Period         : Period ${slot.period + 1}
• Class / Section: ${slot.className}
• Subject        : ${slot.subject} (${slot.type.toUpperCase()})
• Assigned Room  : ${slot.room}
• On-Leave Faculty: ${absentTeacher.name} (${absentTeacher.email})
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Please ensure to collect the lesson plan or attendance sheet for this session.

Best regards,
Academic Scheduling & Dean Office
AI Smart Timetable Generator (NEP 2020)
`;

    return {
      recipientName: proxyTeacher.name,
      recipientEmail: proxyTeacher.email,
      subject,
      body,
      date,
      period: slot.period + 1,
      className: slot.className
    };
  }
}

// Global instance
const substitutionEngine = new SubstitutionEngine();
