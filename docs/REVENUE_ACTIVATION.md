# CardMint Studio — 수익 활성화 5분 체크리스트

코드·배포·암호화 라이선스 검증·광고 슬롯·SEO는 이미 라이브에 연결되어 있습니다.
실제 은행 계좌 정산과 외부 계정 연동은 **소유자 본인만** 할 수 있으므로 아래 4단계만 진행하면 즉시 결제가 들어옵니다.

## 1. 개인 라이선스 서명 키쌍 생성 (1분, 저장소 밖 안전 폴더)

```powershell
node scripts/keygen.mjs init --out "$env:USERPROFILE\.cardmint\private.jwk"
```

- **비밀키(`private.jwk`)는 절대 git에 커밋하지 마세요.** (`.gitignore` 및 `keygen.mjs`에 이중 차단됨)
- 콘솔에 출력된 **공개키 JWK JSON**을 GitHub 저장소(`devMtn30/cardmint-studio`)의
  `Settings → Secrets and variables → Actions → Variables`에 **`VITE_LICENSE_PUBLIC_KEY_JWK`**로 등록하세요.

## 2. 구매자용 라이선스 키 발급

결제가 들어오면 아래 명령으로 서명된 평생권 키를 1초 만에 발급할 수 있습니다.

```powershell
node scripts/keygen.mjs issue --priv "$env:USERPROFILE\.cardmint\private.jwk" --plan lifetime --email buyer@example.com
```

출력된 `CMPRO1.<payload>.<signature>` 문자열을 구매자에게 전달하면 **별도 서버·DB 없이** 브라우저 WebCrypto ECDSA P-256으로 즉시 정품 인증되어 워터마크 제거·4K·ZIP·광고 제거가 열립니다.

## 3. 결제 링크 연결 (2분)

- **글로벌 ($9 평생권):** Lemon Squeezy 또는 Polar.sh 상품 생성 → 결제 완료 페이지/이메일에 발급 키 안내 → GitHub Actions Variable **`VITE_CHECKOUT_URL_GLOBAL`**에 결제 링크 입력
- **국내 (₩12,900 평생권):** 크몽 전자책/디지털툴 또는 토스/스마트스토어/Polar KR 링크 → **`VITE_CHECKOUT_URL_KR`**에 입력
- (선택) 온라인 자동 검증 서버(Cloudflare Worker 등) 사용 시 **`VITE_LICENSE_VERIFY_URL`** 등록

## 4. 광고 · 앱인토스 수익화 (2분)

- **Google AdSense:** 사이트 등록(`https://devmtn30.github.io/cardmint-studio/`) 후 승인되면 GitHub Actions Variables에 아래 3개 추가:
  - `VITE_AD_PROVIDER` = `adsense`
  - `VITE_ADSENSE_CLIENT_ID` = `ca-pub-xxxxxxxxxxxxxxxx`
  - `VITE_ADSENSE_SLOT_MAIN` = `1234567890`
  - *(Pro 활성화 사용자는 광고 슬롯이 자동으로 완전히 숨겨집니다.)*
- **앱인토스(Apps in Toss):** 누적 예상 수익 5,000원 미만까지는 사업자 등록 없이 인앱 광고 ID 발급 가능. 정산 및 결제 연결 시 일반과세자 등록 후 확장.

## 5. 재배포 트리거

GitHub Actions Variables 저장 후 `Actions → Deploy CardMint Studio to GitHub Pages → Run workflow`를 누르면 환경 변수가 반영되어 재배포됩니다.
