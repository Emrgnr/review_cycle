import { PluginSettingTab, Setting, type App, type Plugin } from "obsidian";
import type { ReviewConfig } from "../core/config";
import type { ReviewService } from "../services/ReviewService";

/**
 * 시험 간격 같은 "동작" 설정. 통과 기준 문장은 목록 화면에서 고친다.
 * 새 설정을 추가하려면: core/config.ts 에 필드 추가 → 여기 number()/toggle 한 줄 추가.
 */
export class ReviewSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    plugin: Plugin,
    private readonly service: ReviewService,
  ) {
    super(app, plugin);
  }

  display(): void {
    const el = this.containerEl;
    el.empty();
    const c = this.service.config;

    this.number("하루 최대 시험 수", "첫 시험과 재시험을 합친 수예요. 넘치는 노드는 다음 날로 밀려요.", "dailyLimit", 1);
    this.number("새로 배운 노트의 첫 시험", "'며칠 뒤'로 등록하거나 재시험할 때 며칠 뒤에 볼지.", "delayedStartDays", 1);

    new Setting(el)
      .setName("통과 후 다음 시험까지 (일)")
      .setDesc("쉼표로 여러 개를 적으면 단계가 늘어나요. 7 → 2번 통과로 졸업, 7, 14 → 3번 통과로 졸업.")
      .addText((t) =>
        t.setValue(c.passIntervalsDays.join(", ")).onChange(async (v) => {
          const days = v
            .split(/[,\s]+/)
            .map((x) => Number(x))
            .filter((x) => Number.isInteger(x) && x >= 1);
          if (days.length > 0) await this.service.updateConfig({ passIntervalsDays: days });
        }),
      );

    this.number("불합격 후 재시험 (일 뒤)", "", "failIntervalDays", 1);
    this.number("검증으로 넘어가는 연속 실패 횟수", "한 단계 안에서 연속으로 이만큼 실패하면 검증으로 가요. 통과하면 0으로 돌아가요.", "failLimit", 1);

    this.number(
      "원문 잠금 (시험 며칠 전부터)",
      "시험까지 남은 일수가 이 값 이하이면 원문 노트를 그냥 열 수 없어요. 파일 탐색기에서 우클릭 → '원문 읽기'로만 열려요. 0이면 시험 당일부터.",
      "lockOriginalDays",
      0,
    );

    new Setting(el)
      .setName("하루가 바뀌는 시각")
      .setDesc("이 시각 전까지는 전날로 쳐요. 새벽에 공부해도 같은 날로 잡히게.")
      .addDropdown((d) => {
        for (let h = 0; h < 24; h++) d.addOption(String(h), `${h}시`);
        d.setValue(String(c.dayStartHour)).onChange(async (v) => this.service.updateConfig({ dayStartHour: Number(v) }));
      });

    new Setting(el)
      .setName("오늘 시험 알림")
      .setDesc("옵시디언을 켤 때와 날짜가 바뀔 때 오늘 볼 시험 수를 알려줘요.")
      .addToggle((t) => t.setValue(c.notifyOnStart).onChange(async (v) => this.service.updateConfig({ notifyOnStart: v })));

    el.createEl("p", {
      text: "복습 기록은 이 볼트의 .obsidian/plugins/review-cycle/data.json 에 저장돼요. 플러그인을 업데이트할 때 이 파일은 지우지 마세요.",
      cls: "setting-item-description",
    });
  }

  private number(name: string, desc: string, key: keyof ReviewConfig, min: number): void {
    new Setting(this.containerEl)
      .setName(name)
      .setDesc(desc)
      .addText((t) => {
        t.inputEl.type = "number";
        t.inputEl.min = String(min);
        t.inputEl.addClass("rv-setting-number");
        t.setValue(String(this.service.config[key])).onChange(async (v) => {
          const n = Number(v);
          if (Number.isInteger(n) && n >= min) await this.service.updateConfig({ [key]: n } as Partial<ReviewConfig>);
        });
      });
  }
}
