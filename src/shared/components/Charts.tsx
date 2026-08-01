import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Polyline, Rect, Text as SvgText } from 'react-native-svg';

interface LineChartProps {
  values: number[];
  labels?: string[];
  width?: number;
  height?: number;
  color?: string;
}

/** Lightweight SVG line chart with per-point dots and optional x-axis labels. */
export const LineChart = React.memo(function LineChart({
  values,
  labels,
  width = 320,
  height = 120,
  color = '#2563EB',
}: LineChartProps) {
  if (values.length < 2) {
    return (
      <View style={styles.placeholder}>
        <Text style={styles.placeholderText}>数据不足，暂无法绘图</Text>
      </View>
    );
  }

  const padding = 8;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;
  const chartHeight = height - padding * 2;
  const stepX = (width - padding * 2) / (values.length - 1);

  const points = values.map((value, index) => ({
    x: padding + index * stepX,
    y: padding + chartHeight - ((value - min) / range) * chartHeight,
  }));
  const polylinePoints = points.map(p => `${p.x},${p.y}`).join(' ');

  return (
    <Svg width={width} height={height}>
      <Polyline
        points={polylinePoints}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {points.map((point, index) => (
        <Circle key={index} cx={point.x} cy={point.y} r={3} fill={color} />
      ))}
      {labels &&
        labels.map((label, index) => (
          <SvgText
            key={index}
            x={points[index].x}
            y={height - 2}
            fontSize={9}
            fill="#94A3B8"
            textAnchor="middle"
          >
            {label}
          </SvgText>
        ))}
    </Svg>
  );
});

interface BarChartProps {
  data: { label: string; value: number }[];
  width?: number;
  height?: number;
  color?: string;
}

/** Lightweight SVG bar chart for small series (≤ ~10 bars). */
export const BarChart = React.memo(function BarChart({
  data,
  width = 320,
  height = 140,
  color = '#10B981',
}: BarChartProps) {
  if (data.length === 0) {
    return (
      <View style={styles.placeholder}>
        <Text style={styles.placeholderText}>暂无数据</Text>
      </View>
    );
  }

  const max = Math.max(...data.map(d => d.value)) || 1;
  const labelSpace = 18;
  const chartHeight = height - labelSpace;
  const barWidth = (width - data.length * 8) / data.length;

  return (
    <Svg width={width} height={height}>
      {data.map((item, index) => {
        const barHeight = (item.value / max) * chartHeight;
        const x = index * (barWidth + 8);
        const y = height - labelSpace - barHeight;
        return (
          <React.Fragment key={index}>
            <Rect
              x={x}
              y={y}
              width={barWidth}
              height={barHeight}
              rx={4}
              fill={color}
              opacity={0.85}
            />
            <SvgText
              x={x + barWidth / 2}
              y={height - 4}
              fontSize={9}
              fill="#94A3B8"
              textAnchor="middle"
            >
              {item.label}
            </SvgText>
          </React.Fragment>
        );
      })}
    </Svg>
  );
});

const styles = StyleSheet.create({
  placeholder: {
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 13,
    color: '#94A3B8',
  },
});
