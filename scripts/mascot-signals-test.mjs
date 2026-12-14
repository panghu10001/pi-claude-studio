// Real DOM signal regressions; invoked by mascot-dom-test through the behavior suite.
export async function runMascotSignalTests(page){
 return page.evaluate(()=>{
  mascot.dispose();const passed=[],signals=signalsModule.createMascotSignals();
  const expect=(ok,label)=>{if(!ok)throw Error(label);passed.push(label)};
  const scope=document.querySelector('[data-session-pane]'),stand=document.querySelector('#actual'),thread=scope.querySelector('.thread-scroll');
  stand.querySelector('.stop-btn')?.remove();scope.querySelector('.transcript-runtime-status')?.remove();
  const context={scope,stand,sessionId:'signals-1'};
  const read=overrides=>signals.read({...context,...overrides});
  const turn=(body,classes='',key='turn-1')=>`<div class="message-row assistant assistant-turn ${classes}" data-minimap-id="${key}"><div class="message-col">${body}</div></div>`;
  thread.innerHTML=turn('<div class="message-error">Old failure</div>');expect(read().moments.length===0&&read().level.animation==='idle','initial historical failure is never a new error event');
  thread.innerHTML=turn('<section class="turn-process active"><div class="tool-row status-running">Old pending</div></section>')+'<div class="message-row user">New prompt</div>';expect(read().level.animation==='idle','older pending tools and active process never define the current turn');
  thread.innerHTML=turn('<section class="turn-process active"><div class="thinking-prose prose-chat">Reasoning</div></section>','streaming');expect(read().level.animation==='thinking','native reasoning streaming remains thinking');
  thread.innerHTML=turn('<div class="prose-chat">Hydrated completed answer</div><div class="message-actions">Copy</div>');expect(read().moments.length===0,'replacing a live transcript with completed history never celebrates');
  thread.innerHTML=turn('<section class="turn-process active"><div class="tool-row status-running">Stale tool</div></section><div class="message-actions">Copy</div>','streaming');expect(read().level.animation==='idle','native completion actions defeat stale streaming and pending-tool flags');
  thread.innerHTML=turn('<div class="message-error">Finished error</div><div class="tool-row status-running">Stale tool</div>','streaming');scope.insertAdjacentHTML('beforeend','<div class="transcript-runtime-status"><div class="working-indicator run-activity-indicator" data-phase="waiting-model">Stale runtime</div></div>');expect(read().level.animation==='idle','terminal failure defeats stale streaming, pending tools and runtime indicator');
  scope.querySelector('.transcript-runtime-status').remove();thread.innerHTML=turn('<div class="transcript-runtime-status"><div class="working-indicator">Historical runtime</div></div>')+'<div class="message-row user">Prompt</div>';expect(read().level.animation==='idle','historical nested runtime status never defines a live run');
  thread.innerHTML='';scope.insertAdjacentHTML('beforeend','<div class="transcript-runtime-status"><div class="working-indicator run-activity-indicator" data-phase="starting">Starting</div></div>');expect(read().level.animation==='thinking','public starting runtime signal works before an assistant row exists');scope.querySelector('.transcript-runtime-status').remove();
  thread.innerHTML=turn('<div class="prose-chat">Live</div>','streaming');read();const row=thread.querySelector('.assistant-turn');row.classList.remove('streaming');row.querySelector('.message-col').insertAdjacentHTML('beforeend','<div class="message-actions">Copy</div>');expect(read().moments.join()==='attention'&&read().moments.length===0,'same physical live row completes once');
  thread.innerHTML=turn('<div class="prose-chat">Live again</div>','streaming');read();thread.querySelector('.message-col').insertAdjacentHTML('beforeend','<div class="tool-row status-error">Tool failed</div>');expect(read().moments.join()==='error'&&read().moments.length===0,'new tool failure in the current live row reacts once');
  thread.querySelector('.assistant-turn').dataset.minimapId='other-turn';thread.querySelector('.assistant-turn').classList.remove('streaming');thread.querySelector('.message-col').innerHTML='<div class="message-actions">Hydrated completion</div>';expect(read().moments.length===0,'reused physical row with a different turn anchor never completes the old run');
  thread.innerHTML=turn('<div class="prose-chat">Before switch</div>','streaming');read();thread.querySelector('.assistant-turn').classList.remove('streaming');thread.querySelector('.message-col').innerHTML='<div class="message-actions">After switch</div>';expect(read({sessionId:'signals-2'}).moments.length===0,'switching session identity discards live-run evidence');
  thread.innerHTML='<section class="permission-card">Approve</section>';const approval=thread.firstElementChild;expect(read({stand:approval}).level.animation==='notification','approval-only stand itself is a waiting signal');
  thread.innerHTML=turn('<section class="plan-approval-bar" data-status="pending">Historical pending</section><div class="message-actions">Copy</div>');expect(read().level.animation==='idle','completed historical approval never holds the waiting state');
  thread.innerHTML='';signals.dispose();return passed;
 });
}
