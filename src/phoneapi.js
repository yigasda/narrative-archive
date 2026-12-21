// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// 폰 화면이 부르는 창구 (P). 화면은 아래 이름들을 phonedata.js 등에서 직접 부르지 않고 P.이름(...)으로 불러요.
// 폰 함수를 그대로, 같은 인자로 불러요.
// (phoneai.js 먼저: phonedata.js와 서로 부르는 사이라, 이 순서여야 어디서 처음 불러도 읽혀요)
import { makeDraft, recordVoice, takePhoto, writeEntry } from './phoneai.js';
import {
    prepareWealth, rereadPlaces, preparePhone, settleBranch, ensureYear, setStoryYear, storyYear, fillDevice, fillMoney,
    fillVoice, makePhone, retryMoney, storyNow, statusAt, phoneBlock,
} from './phonedata.js';
import { collectInvestmentRecords, fillInvestment, fillChartHistory, refreshMarket, refreshBankFX, investmentDate } from './investdata.js';
import { fillDelivery, fillLife, fillScreen, refreshNearby } from './phonelife.js';
import { learnVoices, pickVoices } from './phonetr.js';

// 함수를 같은 인자로 그대로 (늘 약속을 돌려줘요: 바로 던진 오류도 약속의 실패로)
const call = one => async (...a) => one(...a);

// 지금 · 상태창 (nowOn: 화면이 부르는 그대로 storyNow(p), 메타는 안 넘겨요)
const nowOn = p => storyNow(p);
const storyNowP = (...a) => storyNow(...a);
const statusAtP = (...a) => statusAt(...a);
// 화면에 보이는 연도 (p.year를 화면이 직접 읽던 자리): 폰의 연도 그대로
const yearOn = p => p?.year;
const storyYearP = (...a) => storyYear(...a);
const ensureYearP = (...a) => ensureYear(...a);
const setStoryYearP = (...a) => setStoryYear(...a);
// 롤플에 넣기 (m: 채팅의 메타)
const phoneBlockP = m => phoneBlock(m);
// 분기 알아채기
const settleBranchP = async (...a) => settleBranch(...a);
// 결제 다시 읽기 (롤플 메시지를 다시 읽어요)
const retryMoneyP = async (...a) => retryMoney(...a);
// 평가 날짜 (m, p): 화면이 그릴 때마다 물어서 오류 없이 바로 답해요
const investmentDateP = (...a) => investmentDate(...a);
// 폰 만들기 준비 (m, owner, opts): 위치 · 연도를 먼저 읽어 두기
const preparePhoneP = async (...a) => preparePhone(...a);
// 폰 만들기 (m, owner, opts)
const makePhoneP = (...a) => makePhone(...a);

export const P = Object.freeze({
    // 폰 만들기 · 다시 만들기
    preparePhone: preparePhoneP, makePhone: makePhoneP, rereadPlaces: call(rereadPlaces),
    // 앱 채우기
    fillMoney: call(fillMoney), retryMoney: retryMoneyP, fillVoice: call(fillVoice), fillDevice: call(fillDevice),
    fillLife: call(fillLife), fillDelivery: call(fillDelivery), fillScreen: call(fillScreen), refreshNearby: call(refreshNearby),
    learnVoices: call(learnVoices), pickVoices: call(pickVoices),
    // 앱 안에서 하나 만들기
    takePhoto: call(takePhoto), writeEntry: call(writeEntry), makeDraft: call(makeDraft), recordVoice: call(recordVoice),
    // 돈 · 투자
    prepareWealth: call(prepareWealth), collectInvestmentRecords: call(collectInvestmentRecords), fillInvestment: call(fillInvestment),
    fillChartHistory: call(fillChartHistory), refreshMarket: call(refreshMarket), refreshBankFX: call(refreshBankFX),
    investmentDate: investmentDateP,
    // 지금 · 연도 · 상태창
    storyNow: storyNowP, nowOn, yearOn, statusAt: statusAtP, storyYear: storyYearP, setStoryYear: setStoryYearP, ensureYear: ensureYearP,
    // 분기 · 롤플에 넣기
    settleBranch: settleBranchP, phoneBlock: phoneBlockP,
});
