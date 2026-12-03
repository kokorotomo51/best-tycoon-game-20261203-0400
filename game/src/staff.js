// Hawkers: hired hands who speed up the busiest stall. Assignment is
// automatic and re-checked every second, so the player hires and the
// lane sorts itself out.

/** Plots with stalls, longest queue first, for hawker assignment. */
export function rankStallsByQueue(state) {
  return state.plots
    .map((plot, i) => ({ i, queue: plot.stall ? plot.stall.queue.length : 0, has: !!plot.stall }))
    .filter((p) => p.has)
    .sort((a, b) => b.queue - a.queue);
}

/** Reassign every hawker to the stall with the longest queue. */
export function assignStaff(state) {
  const busy = rankStallsByQueue(state);
  for (const plot of state.plots) {
    if (plot.stall) plot.stall.staffId = null;
  }
  const assigned = new Set();
  for (const member of state.staff) {
    const target = busy.find((p) => !assigned.has(p.i) && p.queue > 0);
    if (target) {
      assigned.add(target.i);
      member.stallIndex = target.i;
      state.plots[target.i].stall.staffId = member.id;
    } else {
      const idle = busy.find((p) => !assigned.has(p.i));
      if (idle) {
        assigned.add(idle.i);
        member.stallIndex = idle.i;
        state.plots[idle.i].stall.staffId = member.id;
      } else {
        member.stallIndex = -1;
      }
    }
  }
}

/** The stall a hawker is working at, for the staff view. */
export function staffStallName(state, member) {
  if (member.stallIndex < 0) return 'Resting';
  const plot = state.plots[member.stallIndex];
  if (!plot || !plot.stall) return 'Resting';
  return plot.stall.type;
}
