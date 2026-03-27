# 금융시장 리스크 감시 대시보드

링크 하나로 접속하면 자동으로 최신 금융 데이터를 불러와 시장 붕괴 전조를 감시하는 웹앱입니다.

## 모니터링 지표

| 지표 | 데이터 소스 |
|------|------------|
| VIX (공포지수) | FRED / VIXCLS |
| 미국 10년물 국채금리 | FRED / DGS10 |
| 하이일드 신용스프레드 | FRED / BAMLH0A0HYM2 |
| WTI 원유 | FRED / DCOILWTICO |
| USD/JPY 환율 | Frankfurter API |
| 실업률 | FRED / UNRATE |
| 신규 실업수당 청구 | FRED / ICSA |

---

## 1. FRED API 키 발급

1. https://fred.stlouisfed.org/docs/api/api_key.html 접속
2. 계정 생성 후 API 키 발급 (무료, 이메일 인증 필요)
3. 키를 복사해 둡니다

---

## 2. 로컬 실행

```bash
# 1) 저장소 클론 또는 파일 복사 후 해당 폴더로 이동
cd risk-dashboard

# 2) 의존성 설치
npm install

# 3) 환경변수 파일 생성
cp .env.local.example .env.local
# .env.local 파일을 열고 발급받은 FRED API 키 입력
# FRED_API_KEY=abcdefg12345...

# 4) 개발 서버 실행
npm run dev

# 브라우저에서 http://localhost:3000 접속
```

---

## 3. Vercel 배포 (링크 하나로 접속 가능하게 만들기)

### 방법 A: Vercel CLI (터미널)

```bash
# 1) Vercel CLI 설치
npm i -g vercel

# 2) 배포 (처음엔 로그인 안내가 뜸)
vercel

# 3) 환경변수 등록
vercel env add FRED_API_KEY
# → 프롬프트에 API 키 값 입력, Environment: Production 선택

# 4) 재배포 (환경변수 적용)
vercel --prod
```

### 방법 B: Vercel 웹사이트 (GUI)

1. https://vercel.com 로그인
2. "New Project" → GitHub 레포 연결 또는 폴더 드래그
3. 프로젝트 생성 후 **Settings → Environment Variables**로 이동
4. 아래 변수 추가:
   - Name: `FRED_API_KEY`
   - Value: (발급받은 키)
   - Environment: Production, Preview, Development 모두 체크
5. **Deployments** 탭에서 최신 배포를 Redeploy

---

## 폴더 구조

```
risk-dashboard/
├── app/
│   ├── api/
│   │   └── dashboard/
│   │       └── route.ts   ← 서버에서 FRED/환율 API 호출
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx           ← 대시보드 UI
├── lib/
│   ├── fred.ts            ← FRED/Frankfurter 데이터 가져오기
│   ├── risk.ts            ← 리스크 판정 로직
│   └── types.ts           ← TypeScript 타입 정의
├── .env.local.example
├── next.config.js
├── package.json
└── tsconfig.json
```

---

## 자주 묻는 질문

**Q: 데이터가 안 뜨면?**
- `.env.local`에 `FRED_API_KEY`가 올바르게 입력됐는지 확인
- Vercel이라면 Environment Variables에 키가 등록됐는지 확인 후 Redeploy

**Q: 데이터가 어제 날짜로 나오는데?**
- FRED는 장 마감 후 업데이트되므로 1~2일 지연이 정상입니다

**Q: 더 자주 업데이트하고 싶으면?**
- `lib/fred.ts`의 `revalidate: 3600` 값을 줄이면 됩니다 (초 단위)
