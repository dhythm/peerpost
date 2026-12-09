import type { FeedbackCategory } from './types';

export interface WritingTemplate {
  steps: { label: string; hint: string }[];
  examples: string[];
  skeleton: string;
}

const steps = [
  {
    label: '事実',
    hint: 'いつ・どこで・何があったか。具体的な場面や行動を書きます。',
  },
  {
    label: '影響',
    hint: 'それによって何が助かったか、または何に困ったかを書きます。',
  },
  {
    label: '期待',
    hint: 'これからも続けてほしいこと、次に試してほしいことを書きます。',
  },
];

export const writingTemplates: Record<FeedbackCategory, WritingTemplate> = {
  strength: {
    steps,
    examples: [
      '先日の障害対応で、原因の切り分け結果をすぐに共有してくれました。そのおかげでチーム全体が落ち着いて復旧に集中できました。また頼らせてください。',
      '顧客インタビューの段取りが的確で、開発側が本質的な議論に集中できました。聞きたいことを先に整理してくれる進め方が助かっています。',
    ],
    skeleton:
      '【事実】（いつ・どこで・何をしてくれたか）\n【影響】（それで何が助かったか）\n【期待】（これからもお願いしたいこと）',
  },
  growth: {
    steps,
    examples: [
      '会議で結論から話し始める場面があり、背景を知らないメンバーが置いていかれがちでした。最初に前提を一言添えてもらえると、全員が同じ絵を見て議論できます。',
      '設計の判断理由がドキュメントに残っていないと、後から追う人が意図を推測することになります。決めた理由を一行だけ残してもらえると助かります。',
    ],
    skeleton:
      '【事実】（いつ・どこで・どんな場面だったか）\n【影響】（それで何に困ったか）\n【期待】（次に試してもらえると助かること）',
  },
};
