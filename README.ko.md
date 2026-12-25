# CastDeck

**ChatGPT·Google Gemini·PixAI를 위한 로컬 우선 캐릭터 참조 시트 관리 및 프롬프트 디렉터.**

[![CI](https://github.com/XelestiaIXIX/castdeck/actions/workflows/ci.yml/badge.svg)](https://github.com/XelestiaIXIX/castdeck/actions/workflows/ci.yml)
[![Manifest V3](https://img.shields.io/badge/Chrome%20Extension-MV3-4f46e5.svg)](#설치-방법)
[![Zero Backend](https://img.shields.io/badge/Backend-서버%20없음%20%2F%20로컬%20우선-059669.svg)](#개인정보-및-아키텍처)
[![License: MIT](https://img.shields.io/badge/License-MIT-slate.svg)](LICENSE)

[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | 한국어

<p align="center">
  <img src="docs/demo-workflow.svg" alt="CastDeck 워크플로우 데모" width="100%">
</p>

---

## 왜 CastDeck인가요?

웹 AI 이미지 생성기에서 동일한 오리지널 캐릭터(OC, 만화, 스토리보드)를 꾸준히 그릴 때 반복되는 4가지 불편함을 브라우저 안에서 바로 해결합니다.

1. **매번 파일 다시 올리기**: 새 채팅마다 정면, 옆모습, 체형 시트를 찾아 업로드하는 수고를 줄입니다.
2. **부정어 역소환 방지**: `"안경 없음"`이라고 쓰면 오히려 안경이 그려지는 현상을 막기 위해, 충돌하는 기본 특징을 지시문에서 깔끔하게 생략합니다.
3. **웹 에디터 호환성**: ProseMirror / Lexical / Quill 에디터의 긴 붙여넣기 접힘, 빈 줄 깨짐, 지연 로딩 업로드 메뉴를 안정적으로 제어합니다.
4. **다중 캐릭터 섞임 방지**: 두 캐릭터가 함께 나올 때 한쪽의 머리색이나 장신구 변경이 다른 캐릭터에 영향을 주지 않도록 관리합니다.

**CastDeck**은 서버·CLI·계정 없이 **100% 브라우저 로컬**에서 동작합니다.

---

## 주요 기능

<p align="center">
  <img src="docs/ui-overview.svg" alt="CastDeck 팝업 및 스튜디오 화면" width="100%">
</p>

- **3개 사이트 크로스 인젝션 엔진 (`ChatGPT` / `Gemini` / `PixAI`)**
  - **ChatGPT**: SPA 대화 전환 안전 추적, Markdown 보존 검증, 긴 텍스트(1,000자 이상) 일반 텍스트 유지, 라이브러리 동일 파일 재사용(`dHash` 썸네일 검증).
  - **Google Gemini**: 지연 로딩 `<uploader>` 메뉴 제어, Lexical 붙여넣기, Quill 빈 줄 `<p><br></p>` 보존, 체형 우선 정렬.
  - **PixAI**: 이미지 선택 다이얼로그 자동 제어, 최대 6슬롯 관리, 크레딧 변화 안내, `@이미지N` 자리표시자 자동 `@` 태그 변환.
- **4개 언어 완전 지원 (English / 简体中文 / 日本語 / 한국어)**
  - UI, 프리셋, 데모 캐릭터, 지시 블록, 그리고 각 AI 사이트의 한/일/중/영 버튼 라벨을 기본 지원합니다.
- **비주얼 참조 시트 스튜디오**
  - PNG / JPG / WebP / SVG 드래그 앤 드롭(정면, 옆모습, 체형, 통합, 소품). 최대 2048px 자동 리사이즈 및 SHA-256 지문 생성.
  - 원클릭 **데모 캐릭터 불러오기 (Aria & Kael)** 및 JSON 백업/복원 지원.
- **선택 사항: BYOK AI 의미 충돌 체크**
  - 기본값은 꺼짐(로컬 키워드 규칙으로 지연 없이 동작). 본인의 OpenAI 호환 또는 Gemini API 키를 연결하면 다중 캐릭터 주어 분리 분석을 사용할 수 있습니다.

---

## 설치 방법

1. [Releases](https://github.com/XelestiaIXIX/castdeck/releases/latest)에서 `castdeck-v0.2.0.zip`을 받아 압축을 풉니다.
2. `chrome://extensions/`(Brave / Edge 동일)에서 **개발자 모드**를 켭니다.
3. **압축해제된 확장 프로그램을 로드합니다**를 눌러 압축을 푼 폴더를 선택합니다.
4. **CastDeck → 캐릭터 관리**에서 **데모 캐릭터 불러오기 (Aria & Kael)** 또는 직접 만든 참조 시트를 추가합니다.
5. ChatGPT / Gemini / PixAI 탭을 새로고침하고 `+` 버튼 옆 **디렉터+참조** / **참조만 첨부** / **디렉터만 입력**을 클릭하세요.

---

## 개인정보 및 아키텍처

- **100% 로컬 우선**: 캐릭터 설정과 참조 이미지는 브라우저 `chrome.storage.local`(`unlimitedStorage`)에만 저장됩니다.
- **최소 권한**: 기본 권한은 `chatgpt.com`, `chat.openai.com`, `gemini.google.com`, `pixai.art`에만 한정되며, BYOK 외부 API는 사용자가 켤 때만 `optional_host_permissions`로 요청합니다.
- **자동 전송 없음**: 초안 준비까지만 수행하며, 최종 확인과 전송은 항상 사용자가 직접 합니다.

---

## 라이선스

[MIT](LICENSE)
