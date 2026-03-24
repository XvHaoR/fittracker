export const BAIDU_MAP_API_KEY_SETTING = 'baidu_map_api_key';

export interface BaiduRoutePoint {
  latitude: number;
  longitude: number;
}

export function buildBaiduStaticMapUrl(apiKey: string, points: BaiduRoutePoint[]) {
  if (!apiKey || points.length < 2) {
    return null;
  }

  const limitedPoints = points.slice(0, 80);
  const path = limitedPoints.map(point => `${point.longitude},${point.latitude}`).join(';');
  const pathStyle = `4,0x2563EB,1,0x2563EB,0.85,${path}`;

  return `https://api.map.baidu.com/staticimage/v2?ak=${encodeURIComponent(apiKey)}&width=960&height=480&paths=${encodeURIComponent(pathStyle)}`;
}
