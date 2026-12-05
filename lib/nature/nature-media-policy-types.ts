export type NatureMediaPolicy = {
  documentVisible: boolean;
  /** 低电量且未插电：前台自然视频仅走静图（无 getBattery 时为 false） */
  lowBatteryStatic: boolean;
  saveData: boolean;
  /** `navigator.deviceMemory`（GB），Chrome 等；未知为 undefined */
  deviceMemoryGb: number | undefined;
};
