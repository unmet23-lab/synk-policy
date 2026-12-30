(function () {
  'use strict';

  if (!window.SynkFirst || typeof window.SynkFirst.mount !== 'function') return;
  const { root, en, btn, el, copy, feedback } = window.SynkFirst.mount('hotel');
  if (!root) return;

  const isEn = typeof en === 'boolean'
    ? en
    : Boolean(
        document.documentElement &&
        document.documentElement.lang &&
        document.documentElement.lang.startsWith('en')
      );

  const COPY = isEn
    ? {
        eyebrow: 'Hotel Front-Desk Practice',
        title: 'Calm Hotel Front-Desk Practice',
        lead: 'Review the clues for a checkout billing question and a shift handover, choose the most reliable action, and practice the exact words to say on duty.',
        principleNotice: 'Core principle: hold and verify facts first. Never mention another room number to a guest, never assume a billing error or assign fault before checking, and never state an unfinished task as already done.',
        stepProgress: function (idx, total, statusText) {
          return 'Scenario ' + idx + ' of ' + total + '. ' + statusText;
        },
        statuses: {
          choosing: 'Pick the most appropriate response from the three choices below.',
          recommendedSelected: 'Reliable choice. This response protects accuracy, calmness, and trust.',
          cautionSelected: 'This choice can cause confusion or distress. Review the specific reason below and try again.',
          completed: 'You have completed both front-desk practice scenarios.'
        },
        actions: {
          retry: 'Try again',
          nextScenario: 'Next scenario',
          practiceToggle: 'Mark self-practice',
          practiceDoneNote: 'Self-practice marked. This check only records your own practice and does not record or evaluate actual speech.',
          copyScript: 'Copy staff script',
          reset: 'Start over'
        },
        labels: {
          cautionHeading: 'Why this needs caution',
          recommendedHeading: 'Why this works best',
          avoidLinePrefix: 'Phrase to avoid: ',
          completedEyebrow: 'Free Practice Completed',
          completedTitle: 'Both Front-Desk Scenarios Completed',
          completedSummary: 'In Scenario 1, without mentioning another room number to the guest or assuming a billing error before verification, you held payment, checked the original voucher, confirmed with a supervisor, and corrected the bill and apologized after verification. In Scenario 2, you clearly separated completed towel delivery from the pending heating check and handed over the guest follow-up.',
          pathsEyebrow: 'Learning & Training Options',
          pathsTitle: 'Free Practice vs. Enterprise Team Training',
          freeCardEyebrow: 'Free Individual Practice',
          freeCardBody: 'Both interactive scenarios above are free, and you can continue practicing a full hotel shift flow online at no cost.',
          freeCardLink: 'Open free SYNK PATH hotel practice',
          paidCardEyebrow: 'Paid Enterprise Training & Quote',
          paidCardBody: 'Custom paid training programs and quotes for hotel or resort teams are available in the enterprise section right below.',
          paidCardLink: 'Move to enterprise training and quote below'
        },
        scenarios: [
          {
            id: 'checkout_1105_1150',
            scenarioTitle: 'Scenario 1. Room 1105 Checkout Bill & Room 1150 Minibar Slip',
            situation: 'At checkout, the guest from Room 1105 reviews the bill and says they never used the minibar. Looking at the paperwork, you see two documents together: the Room 1105 bill and an attached minibar slip marked Room 1150.',
            clues: [
              {
                tag: 'Clue 1. Room 1105 Checkout Bill',
                main: 'Guest Room: 1105, Minibar charge listed on invoice',
                detail: 'The departing guest calmly states that nobody opened or used the minibar during the stay.'
              },
              {
                tag: 'Clue 2. Room 1150 Minibar Slip',
                main: 'Slip Room Number: 1150, Attached to the Room 1105 bill',
                detail: 'The room numbers differ (1105 vs. 1150). Never mention another room number to the guest or assume a billing error before checking the original voucher.'
              }
            ],
            question: 'What is the most reliable action for the front-desk staff to take right now?',
            practiceHeading: 'Self-Practice: What to Say to the Guest',
            practiceGuide: 'Read the script on your own (actual speech is not recorded or evaluated). Confirm that you do not mention another room number or assume a billing error upfront, and follow the order: hold payment, check the original voucher, confirm with a supervisor, then correct and apologize after verification.',
            options: [
              {
                id: 'hold_and_verify',
                label: 'Hold payment, check the original voucher, confirm with a supervisor, and correct the bill and apologize after verification, without mentioning another room number',
                isRecommended: true,
                reason: 'Holding payment first avoids an unverified charge while protecting privacy by not mentioning another room number to the guest. You check the original voucher and confirm with a supervisor before deciding whether the charge is wrong, then correct the bill, reconfirm with the guest, and apologize.',
                staffLine: 'I will put the payment on hold first while we check the minibar item you mentioned. I will verify the original voucher right away and confirm with my supervisor; once confirmed, we will correct the bill if needed, review the updated statement with you, and sincerely apologize for the inconvenience.'
              },
              {
                id: 'charge_first',
                label: 'Charge the full invoice amount first and tell the guest a refund will be issued later if confirmed',
                isRecommended: false,
                reason: 'A room-number discrepancy is already visible in the desk paperwork. Charging the full amount before verifying creates avoidable financial stress and refund delays. Hold payment first, check the original voucher, and confirm with a supervisor.',
                staffLine: 'Please pay the full total on the bill first, and if it turns out to be wrong later, we will process a refund.'
              },
              {
                id: 'blame_staff',
                label: 'Mention the other room number to the guest, assume a wrong charge by the night shift before checking, or question the guest first',
                isRecommended: false,
                reason: 'Mentioning another room number to the guest exposes room information, and assuming a billing error, blaming a coworker, or doubting the guest before checking the original voucher damages trust. Hold payment, check the original voucher, and confirm with a supervisor before correcting and apologizing.',
                staffLine: 'A slip for Room 1150 is mixed in here, so the night clerk billed you wrong. Or are you certain nobody in your room opened the minibar?'
              }
            ]
          },
          {
            id: 'shift_handover',
            scenarioTitle: 'Scenario 2. Shift Handover (Pending Heating Check, Completed Towels)',
            situation: 'It is shift change time at the front desk. Two guest requests came in earlier: extra towel delivery for one room has already been completed, while a heating inspection request for another room is still unfinished.',
            clues: [
              {
                tag: 'Handover Clue 1. Towel Delivery Completed',
                main: 'Status: Completed, Extra towels delivered to the room',
                detail: 'No further room visit is needed; record clearly as a finished item so work is not duplicated.'
              },
              {
                tag: 'Handover Clue 2. Heating Check Pending',
                main: 'Status: Pending, Heating inspection not yet finished',
                detail: 'Requires the incoming shift to verify inspection progress and update the guest once confirmed.'
              }
            ],
            question: 'Which handover action and message best prepares the incoming shift?',
            practiceHeading: 'Self-Practice: What to Say at Shift Handover',
            practiceGuide: 'Read the handover on your own (actual speech is not recorded or evaluated) and check that completed work (towels), pending work (heating check), and the exact guest update action stay clearly separated.',
            options: [
              {
                id: 'lump_together',
                label: 'Group both items together as being handled and mainly emphasize that the towels were delivered',
                isRecommended: false,
                reason: 'Blending a completed delivery with an unfinished heating check makes it easy for the next shift to assume everything is resolved and miss following up on the room heating.',
                staffLine: 'Today’s room requests are being taken care of, and we already got those extra towels delivered earlier.'
              },
              {
                id: 'separate_clear_handover',
                label: 'Separate the completed towel delivery from the pending heating check, and hand over the check-and-update action clearly',
                isRecommended: true,
                reason: 'Drawing a clear boundary between finished towel delivery and the unfinished heating check ensures the incoming staff tracks the inspection and informs the guest accurately.',
                staffLine: 'Here is our shift handover. The extra towel delivery request is completed. In the other room, the heating check request is still pending. Please confirm the inspection status and update the guest as soon as it is checked.'
              },
              {
                id: 'promise_done_soon',
                label: 'Tell the guest right now that the heating check is practically done and will wrap up immediately',
                isRecommended: false,
                reason: 'Promising completion on an unfinished heating check before verifying its real status risks breaking your word if maintenance needs more time. Hand over the pending status honestly and update after checking.',
                staffLine: 'Your towels were delivered, and the heating check will definitely be finished right away, so everything is all set.'
              }
            ]
          }
        ]
      }
    : {
        eyebrow: '업종 맞춤 교육 미리 보기',
        title: '호텔 프런트 상황별 응대 연습',
        lead: '업종에 맞춘 교육이 어떤지 무료로 풀어 보는 연습입니다. 행동 셋 가운데 하나를 고르면 그 까닭과 현장에서 할 말을 보여 줍니다.',
        principleNotice: '대응 원칙: 먼저 멈추고 사실부터 봅니다. 손님께 다른 방 번호를 말하거나 확인 전에 잘못을 단정하지 않고, 안 끝난 일은 끝난 것처럼 넘기지 않습니다.',
        stepProgress: function (idx, total, statusText) {
          return '진행 ' + idx + ' / ' + total + '. ' + statusText;
        },
        statuses: {
          choosing: '행동 셋 가운데 가장 알맞은 대응을 고릅니다.',
          recommendedSelected: '차분하고 정확한 대응을 잘 골랐습니다.',
          cautionSelected: '손님이나 다음 근무자에게 혼선을 줄 수 있습니다. 아래 이유를 확인하고 다른 행동을 고릅니다.',
          completed: '두 가지 상황을 모두 풀어 보았습니다.'
        },
        actions: {
          retry: '다시 고르기',
          nextScenario: '다음 상황 보기',
          practiceToggle: '연습했음 표시 남기기',
          practiceDoneNote: '화면에 연습했음 표시만 남겼습니다. 목소리를 녹음하거나 점수를 매기지 않습니다.',
          copyScript: '할 말 복사하기',
          reset: '처음부터 다시 풀기'
        },
        labels: {
          cautionHeading: '이 행동을 피해야 하는 이유',
          recommendedHeading: '이 대응이 가장 안전한 이유',
          avoidLinePrefix: '피해야 할 말: ',
          completedEyebrow: '무료 응대 연습 완료',
          completedTitle: '호텔 프런트 두 가지 연습을 마쳤습니다',
          completedSummary: '상황 1에서는 결제를 멈추고 원래 전표와 책임자 확인을 거쳐 고치고 사과했습니다. 상황 2에서는 끝난 수건 배달과 안 끝난 난방 점검을 나누어 다음 근무자에게 넘겼습니다.',
          pathsEyebrow: '무료 연습과 팀 교육',
          pathsTitle: '혼자 더 연습하거나 팀 교육 문의하기',
          freeCardEyebrow: '개인 무료 연습',
          freeCardBody: '이 두 가지는 무료입니다. 무료 연습 화면 SYNK PATH에서 호텔 일을 하루 흐름으로 더 연습합니다.',
          freeCardLink: 'SYNK PATH 무료 호텔 연습 열기',
          paidCardEyebrow: '기업 맞춤 유료 교육과 견적',
          paidCardBody: '호텔과 리조트 팀에 맞춘 유료 교육은 바로 아래에서 무료로 견적을 문의할 수 있습니다.',
          paidCardLink: '기업 교육과 무료 견적 문의하기'
        },
        scenarios: [
          {
            id: 'checkout_1105_1150',
            scenarioTitle: '상황 1. 1105호 계산서에 붙은 1150호 미니바 확인표',
            situation: '1105호 손님이 체크아웃 계산서를 보고 미니바를 쓴 적이 없다고 하십니다. 서류를 보니 1150호 미니바 확인표가 붙어 있습니다.',
            clues: [
              {
                tag: '단서 1. 1105호 체크아웃 계산서',
                main: '1105호 계산서에 미니바 요금이 들어 있음',
                detail: '손님은 머무는 동안 미니바를 쓴 적이 없다고 차분히 말씀하십니다.'
              },
              {
                tag: '단서 2. 1150호 미니바 확인표',
                main: '1150호라고 적힌 확인표가 1105호 계산서에 붙어 있음',
                detail: '계산서(1105호)와 확인표(1150호)의 방 번호가 다릅니다. 어느 쪽 기록이 맞는지 원래 전표부터 맞춰 봐야 합니다.'
              }
            ],
            question: '이때 프런트 직원은 어떻게 대응하는 것이 가장 알맞습니까?',
            practiceHeading: '손님께 할 말 소리 내어 읽기',
            practiceGuide: '목소리를 녹음하거나 점수를 매기지 않습니다. ① 결제 멈춤 ② 원래 전표 확인 ③ 책임자 확인 ④ 고쳐서 다시 보여 드리고 사과 차례로 소리 내어 읽은 뒤, 확인 표시만 남겨 둘 수 있습니다.',
            options: [
              {
                id: 'hold_and_verify',
                label: '다른 방 번호는 말하지 않고 결제를 멈춘 뒤, 원래 전표와 책임자 확인을 거쳐 고치고 사과합니다',
                isRecommended: true,
                reason: '다른 방 번호를 말하지 않아 객실 정보를 지키고, 확인 전에 잘못을 단정하지 않아 안전합니다. 결제를 멈춘 뒤 원래 전표와 책임자 확인을 거쳐 맞게 고치고 사과합니다.',
                staffLine: '미니바 요금은 결제를 잠시 멈추겠습니다. 바로 원래 전표를 맞춰 보고 책임자 확인을 거친 뒤, 맞게 고쳐 다시 보여 드리겠습니다. 불편을 드려 죄송합니다.'
              },
              {
                id: 'charge_first',
                label: '우선 계산서 금액대로 결제받고 나중에 확인해 환불해 드린다고 안내합니다',
                isRecommended: false,
                reason: '서류의 방 번호가 다른데 결제부터 받으면 손님께 부담이 되고 환불도 번거로워집니다. 결제를 잠시 멈추고 원래 전표부터 맞춰 봐야 합니다.',
                staffLine: '우선 계산서 금액대로 결제해 주시면, 나중에 확인해서 차액을 환불해 드리겠습니다.'
              },
              {
                id: 'blame_staff',
                label: '손님께 다른 방 번호를 말하며 확인 전에 직원 실수로 단정하거나 손님을 의심합니다',
                isRecommended: false,
                reason: '손님께 다른 방 번호를 말하면 투숙객 정보 보호에 어긋납니다. 원래 전표를 보기도 전에 동료 실수로 돌리거나 손님을 의심하면 믿음이 깨지므로 사실 확인부터 거쳐야 합니다.',
                staffLine: '1150호 전표가 섞인 걸 보니 야간 직원이 실수했나 봅니다. 혹시 어젯밤에 일행분이 미니바를 여신 적도 없으십니까?'
              }
            ]
          },
          {
            id: 'shift_handover',
            scenarioTitle: '상황 2. 교대 때 끝난 수건 배달과 안 끝난 난방 점검 넘기기',
            situation: '프런트 교대 시간입니다. 한 객실의 수건 추가 배달은 끝났지만, 다른 객실의 난방 점검은 아직 끝나지 않았습니다.',
            clues: [
              {
                tag: '단서 1. 끝난 수건 배달',
                main: '객실에 추가 수건 전달을 마침',
                detail: '다시 찾아가는 일이 없도록 끝난 일로 분명히 알려 줍니다.'
              },
              {
                tag: '단서 2. 안 끝난 난방 점검',
                main: '다른 객실의 난방 점검이 아직 안 끝남',
                detail: '다음 근무자가 진행 상태를 확인하고 손님께 알려야 합니다.'
              }
            ],
            question: '다음 근무자에게 어떻게 넘겨주는 것이 가장 정확합니까?',
            practiceHeading: '인수인계할 말 소리 내어 읽기',
            practiceGuide: '녹음하거나 점수를 매기지 않습니다. ① 끝난 수건 배달 ② 안 끝난 난방 점검 ③ 확인 뒤 손님 안내를 나누어 읽어 봅니다.',
            options: [
              {
                id: 'lump_together',
                label: '두 요청을 묶어 처리 중이라 말하고 끝난 수건 배달만 강조합니다',
                isRecommended: false,
                reason: '끝난 일과 안 끝난 일을 섞어 말하면 다음 근무자가 난방 점검도 끝난 줄 알고 확인을 놓칠 수 있습니다.',
                staffLine: '객실 요청은 다 챙기고 있고, 아까 들어온 수건 배달은 마쳤습니다.'
              },
              {
                id: 'separate_clear_handover',
                label: '끝난 수건 배달과 안 끝난 난방 점검을 나누고, 확인 뒤 손님께 알리게 넘깁니다',
                isRecommended: true,
                reason: '끝난 일과 남은 일을 나누어 넘겨야 다음 근무자가 난방 점검 상태를 놓치지 않고 확인해 손님께 알릴 수 있습니다.',
                staffLine: '인수인계 드립니다. 수건 배달은 마쳤습니다. 다른 객실의 난방 점검은 아직 안 끝났으니, 진행 상태를 확인한 뒤 손님께 안내해 주시기 바랍니다.'
              },
              {
                id: 'promise_done_soon',
                label: '점검 상태를 확인하기 전에 손님께 난방 점검이 곧 끝난다고 먼저 안내합니다',
                isRecommended: false,
                reason: '아직 안 끝난 점검을 확인도 없이 금방 끝난다고 약속하면, 수리가 길어질 때 약속을 어기게 되어 손님의 믿음을 잃습니다.',
                staffLine: '손님, 수건은 전달했고 난방 점검도 금방 끝날 테니 걱정하지 않으셔도 됩니다.'
              }
            ]
          }
        ]
      };

  const state = {
    scenarioIndex: 0,
    selectedOptionId: null,
    practicedAloud: false,
    completed: false
  };

  function focusSafely(node) {
    if (!node || typeof node.focus !== 'function') return;
    try {
      node.focus({ preventScroll: true });
    } catch (err) {
      node.focus();
    }
  }

  root.textContent = '';

  const eyebrowEl = el('p', 'sf-eyebrow', COPY.eyebrow);
  const titleEl = el('h2', 'sf-title');
  titleEl.id = 'sf-hotel-title';
  const leadEl = el('p', 'sf-lead');
  const principleEl = el('p', 'sf-note');

  root.appendChild(eyebrowEl);
  root.appendChild(titleEl);
  root.appendChild(leadEl);
  root.appendChild(principleEl);

  const practicePanel = el('section', 'sf-panel');
  practicePanel.setAttribute('aria-labelledby', 'sf-hotel-scenario-heading');

  const progressEl = el('p', 'sf-note');
  progressEl.setAttribute('role', 'status');
  progressEl.setAttribute('aria-live', 'polite');

  const scenarioHeading = el('h3', 'sf-sub');
  scenarioHeading.id = 'sf-hotel-scenario-heading';
  scenarioHeading.tabIndex = -1;

  const situationEl = el('p');
  const cluesGrid = el('div', 'sf-grid');

  const questionEl = el('p');
  questionEl.id = 'sf-hotel-question';

  const choicesRow = el('div', 'sf-row');
  choicesRow.setAttribute('role', 'group');
  choicesRow.setAttribute('aria-labelledby', 'sf-hotel-question');

  const resultBox = el('div', 'sf-result');
  resultBox.hidden = true;

  const resultAnnounce = el('div');
  resultAnnounce.setAttribute('aria-live', 'polite');
  resultAnnounce.setAttribute('aria-atomic', 'true');

  const resultInteractive = el('div');

  resultBox.appendChild(resultAnnounce);
  resultBox.appendChild(resultInteractive);

  practicePanel.appendChild(progressEl);
  practicePanel.appendChild(scenarioHeading);
  practicePanel.appendChild(situationEl);
  practicePanel.appendChild(cluesGrid);
  practicePanel.appendChild(questionEl);
  practicePanel.appendChild(choicesRow);
  practicePanel.appendChild(resultBox);

  root.appendChild(practicePanel);

  const completePanel = el('section', 'sf-panel');
  completePanel.setAttribute('aria-labelledby', 'sf-hotel-complete-heading');
  completePanel.hidden = true;

  const completeEyebrow = el('p', 'sf-eyebrow', COPY.labels.completedEyebrow);
  const completeHeading = el('h3', 'sf-sub');
  completeHeading.id = 'sf-hotel-complete-heading';
  completeHeading.tabIndex = -1;
  const completeSummary = el('p', '');

  const completeActions = el('div', 'sf-row');
  const resetBtn = btn(
    COPY.actions.reset,
    function () {
      state.scenarioIndex = 0;
      state.selectedOptionId = null;
      state.practicedAloud = false;
      state.completed = false;
      completePanel.hidden = true;
      renderScenario();
      focusSafely(scenarioHeading);
    },
    'sf-btn sf-alt'
  );
  resetBtn.setAttribute('data-reset', 'reset');
  completeActions.appendChild(resetBtn);

  completePanel.appendChild(completeEyebrow);
  completePanel.appendChild(completeHeading);
  completePanel.appendChild(completeSummary);
  completePanel.appendChild(completeActions);

  if (typeof feedback === 'function') {
    const feedbackEl = feedback('hotel');
    if (feedbackEl) {
      completePanel.appendChild(feedbackEl);
    }
  }

  root.appendChild(completePanel);

  const pathsPanel = el('section', 'sf-panel');
  pathsPanel.setAttribute('aria-labelledby', 'sf-hotel-paths-heading');

  const pathsEyebrow = el('p', 'sf-eyebrow', COPY.labels.pathsEyebrow);
  const pathsHeading = el('h3', 'sf-sub', COPY.labels.pathsTitle);
  pathsHeading.id = 'sf-hotel-paths-heading';

  const pathsGrid = el('div', 'sf-grid');

  const freeCard = el('div', 'sf-panel');
  freeCard.appendChild(el('p', 'sf-eyebrow', COPY.labels.freeCardEyebrow));
  freeCard.appendChild(el('p', '', COPY.labels.freeCardBody));
  const freeLinkWrap = el('p');
  const freeLink = el('a', 'sf-link', COPY.labels.freeCardLink);
  freeLink.setAttribute('href', '/path/workday/');
  freeLinkWrap.appendChild(freeLink);
  freeCard.appendChild(freeLinkWrap);

  const paidCard = el('div', 'sf-panel');
  paidCard.appendChild(el('p', 'sf-eyebrow', COPY.labels.paidCardEyebrow));
  paidCard.appendChild(el('p', '', COPY.labels.paidCardBody));
  const paidLinkWrap = el('p');
  const paidLink = el('a', 'sf-link', COPY.labels.paidCardLink);
  paidLink.setAttribute('href', '#hotel-team');
  paidLinkWrap.appendChild(paidLink);
  paidCard.appendChild(paidLinkWrap);

  pathsGrid.appendChild(freeCard);
  pathsGrid.appendChild(paidCard);

  pathsPanel.appendChild(pathsEyebrow);
  pathsPanel.appendChild(pathsHeading);
  pathsPanel.appendChild(pathsGrid);

  root.appendChild(pathsPanel);

  let currentChoiceButtons = [];

  function updateProgressBar() {
    const total = COPY.scenarios.length;
    const currentNum = state.scenarioIndex + 1;
    let statusMsg = COPY.statuses.choosing;

    if (state.selectedOptionId) {
      const scenario = COPY.scenarios[state.scenarioIndex];
      const chosen = findOption(scenario, state.selectedOptionId);
      if (chosen) {
        if (chosen.isRecommended) {
          statusMsg = state.completed ? COPY.statuses.completed : COPY.statuses.recommendedSelected;
        } else {
          statusMsg = COPY.statuses.cautionSelected;
        }
      }
    }

    setCleanWrapText(progressEl, COPY.stepProgress(currentNum, total, statusMsg));
  }

  function findOption(scenario, optionId) {
    for (let i = 0; i < scenario.options.length; i += 1) {
      if (scenario.options[i].id === optionId) return scenario.options[i];
    }
    return null;
  }

  function renderResult() {
    const scenario = COPY.scenarios[state.scenarioIndex];
    const chosen = state.selectedOptionId ? findOption(scenario, state.selectedOptionId) : null;

    resultAnnounce.textContent = '';
    resultInteractive.textContent = '';

    if (!chosen) {
      resultBox.hidden = true;
      return;
    }

    resultBox.hidden = false;

    if (!chosen.isRecommended) {
      resultAnnounce.appendChild(el('p', 'sf-eyebrow', COPY.labels.cautionHeading));
      resultAnnounce.appendChild(el('p', '', chosen.reason));
      resultAnnounce.appendChild(
        el('p', 'sf-note', COPY.labels.avoidLinePrefix + '"' + chosen.staffLine + '"')
      );

      const retryRow = el('div', 'sf-row');
      const retryBtn = btn(
        COPY.actions.retry,
        function () {
          state.selectedOptionId = null;
          state.practicedAloud = false;
          state.completed = false;
          completePanel.hidden = true;
          syncChoicePressedStates();
          updateProgressBar();
          renderResult();
          if (currentChoiceButtons.length > 0) {
            focusSafely(currentChoiceButtons[0]);
          }
        },
        'sf-btn sf-alt'
      );
      retryBtn.setAttribute('data-retry', 'retry');
      retryRow.appendChild(retryBtn);
      resultInteractive.appendChild(retryRow);
      return;
    }

    resultAnnounce.appendChild(el('p', 'sf-eyebrow', COPY.labels.recommendedHeading));
    resultAnnounce.appendChild(el('p', '', chosen.reason));

    const scriptPanel = el('div', 'sf-panel');
    scriptPanel.appendChild(el('p', 'sf-eyebrow', scenario.practiceHeading));
    scriptPanel.appendChild(el('p', '', '"' + chosen.staffLine + '"'));
    resultAnnounce.appendChild(scriptPanel);

    const practiceGuideEl = el('p', 'sf-note', scenario.practiceGuide);
    resultInteractive.appendChild(practiceGuideEl);

    const practiceStatusSlot = el('div');
    practiceStatusSlot.setAttribute('role', 'status');
    practiceStatusSlot.setAttribute('aria-live', 'polite');
    function syncPracticeStatus() {
      practiceStatusSlot.textContent = '';
      if (state.practicedAloud) {
        practiceStatusSlot.appendChild(el('p', 'sf-note', COPY.actions.practiceDoneNote));
      }
    }
    syncPracticeStatus();

    const scriptCopySlot = el('div');
    const actionRow = el('div', 'sf-row');

    const practiceBtn = btn(
      COPY.actions.practiceToggle,
      function () {
        state.practicedAloud = !state.practicedAloud;
        practiceBtn.setAttribute('aria-pressed', state.practicedAloud ? 'true' : 'false');
        syncPracticeStatus();
      },
      'sf-btn sf-alt'
    );
    practiceBtn.setAttribute('aria-pressed', state.practicedAloud ? 'true' : 'false');
    actionRow.appendChild(practiceBtn);

    const copyScriptBtn = btn(
      COPY.actions.copyScript,
      function () {
        scriptCopySlot.textContent = '';
        copy(chosen.staffLine, scriptCopySlot);
      },
      'sf-btn sf-alt'
    );
    actionRow.appendChild(copyScriptBtn);

    const isLastScenario = state.scenarioIndex >= COPY.scenarios.length - 1;
    if (!isLastScenario) {
      const nextBtn = btn(
        COPY.actions.nextScenario,
        function () {
          state.scenarioIndex += 1;
          state.selectedOptionId = null;
          state.practicedAloud = false;
          renderScenario();
          focusSafely(scenarioHeading);
        },
        'sf-btn'
      );
      nextBtn.setAttribute('data-next', 'next');
      actionRow.appendChild(nextBtn);
    }

    resultInteractive.appendChild(actionRow);
    resultInteractive.appendChild(practiceStatusSlot);
    resultInteractive.appendChild(scriptCopySlot);
  }

  function syncChoicePressedStates() {
    for (let i = 0; i < currentChoiceButtons.length; i += 1) {
      const buttonEl = currentChoiceButtons[i];
      const choiceId = buttonEl.getAttribute('data-choice');
      buttonEl.setAttribute('aria-pressed', choiceId === state.selectedOptionId ? 'true' : 'false');
    }
  }

  function handleSelectOption(optionId) {
    const scenario = COPY.scenarios[state.scenarioIndex];
    const chosen = findOption(scenario, optionId);
    if (!chosen) return;

    state.selectedOptionId = optionId;
    state.practicedAloud = false;

    const isLastScenario = state.scenarioIndex >= COPY.scenarios.length - 1;
    state.completed = Boolean(chosen.isRecommended && isLastScenario);
    completePanel.hidden = !state.completed;

    syncChoicePressedStates();
    updateProgressBar();
    renderResult();
  }

  function setCleanWrapText(node, text) {
    node.textContent = '';
    var parts = String(text || '').split(/(front-desk|Front-Desk|room-number|check-and-update)/g);
    for (var i = 0; i < parts.length; i += 1) {
      if (!parts[i]) continue;
      if (i % 2 === 1) {
        node.appendChild(el('span', 'sf-nw', parts[i]));
      } else {
        node.appendChild(document.createTextNode(parts[i]));
      }
    }
  }

  function renderScenario() {
    const scenario = COPY.scenarios[state.scenarioIndex];

    setCleanWrapText(scenarioHeading, scenario.scenarioTitle);
    setCleanWrapText(situationEl, scenario.situation);

    cluesGrid.textContent = '';
    scenario.clues.forEach(function (clue) {
      const clueCard = el('div', 'sf-panel');
      clueCard.appendChild(el('p', 'sf-eyebrow', clue.tag));
      clueCard.appendChild(el('p', '', clue.main));
      const detailP = el('p', 'sf-note');
      setCleanWrapText(detailP, clue.detail);
      clueCard.appendChild(detailP);
      cluesGrid.appendChild(clueCard);
    });

    setCleanWrapText(questionEl, scenario.question);

    choicesRow.textContent = '';
    currentChoiceButtons = [];

    scenario.options.forEach(function (opt) {
      const choiceBtn = btn(
        opt.label,
        function () {
          handleSelectOption(opt.id);
        },
        'sf-btn sf-alt'
      );
      choiceBtn.setAttribute('data-choice', opt.id);
      choiceBtn.setAttribute('aria-pressed', opt.id === state.selectedOptionId ? 'true' : 'false');
      currentChoiceButtons.push(choiceBtn);
      choicesRow.appendChild(choiceBtn);
    });

    updateProgressBar();
    renderResult();
  }

  setCleanWrapText(titleEl, COPY.title);
  setCleanWrapText(leadEl, COPY.lead);
  setCleanWrapText(principleEl, COPY.principleNotice);
  setCleanWrapText(completeHeading, COPY.labels.completedTitle);
  setCleanWrapText(completeSummary, COPY.labels.completedSummary);
  renderScenario();
})();
