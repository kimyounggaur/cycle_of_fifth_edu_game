// 설정 화면의 작은 규칙 (설계서 13-2)

/**
 * [움직임 줄이기] 스위치를 on으로 눌렀을 때 저장할 값.
 * 기기가 이미 같은 값을 정해 두었으면 ‘기기 설정을 따름’(null)으로 두고, 다르면 앱이 정한 값으로 적는다.
 */
export const motionSetting = (on: boolean, device: boolean): boolean | null => (on === device ? null : on);
