import { Injectable } from '@angular/core';
import {
  CallSheetData,
  CastMember,
  ParseResult,
  Scene,
  TimelineEntry,
} from '../models/call-sheet.model';

const STORAGE_KEY = 'tiny_call_sheet_v1';
const TIME_RE = /\b(\d{1,2}):(\d{2})(?:\s*(am|pm))?\b/i;
const SCENE_PREFIX_RE = /^(?:sc(?:ene)?\.?\s*#?\s*)([A-Za-z0-9.-]+)\b/i;
const CAST_PARENS_RE = /^(.+?)\s*\(([^)]+)\)\s*$/;
const CAST_AS_RE = /^(.+?)\s+as\s+(.+?)$/i;

@Injectable({ providedIn: 'root' })
export class CallSheetService {
  loadFromStorage(): CallSheetData | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        return null;
      }
      return this.normalizeSheet(new CallSheetData(parsed));
    } catch {
      return null;
    }
  }

  saveToStorage(sheet: CallSheetData): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sheet));
  }

  clearStorage(): void {
    localStorage.removeItem(STORAGE_KEY);
  }

  createBlankSheet(): CallSheetData {
    return new CallSheetData({ id: this.shortId() });
  }

  normalizeSheet(sheet: CallSheetData): CallSheetData {
    return new CallSheetData({
      id: sheet.id || this.shortId(),
      title: sheet.title ?? '',
      shoot_date: sheet.shoot_date ?? '',
      location: sheet.location ?? '',
      general_call_time: sheet.general_call_time ?? '',
      scenes: [...(sheet.scenes ?? [])]
        .map((s) => new Scene(s))
        .sort(
          (a, b) => a.time.localeCompare(b.time) || a.scene_number.localeCompare(b.scene_number)
        ),
      cast: [...(sheet.cast ?? [])]
        .map((c) => new CastMember(c))
        .sort(
          (a, b) => a.call_time.localeCompare(b.call_time) || a.name.localeCompare(b.name)
        ),
    });
  }

  buildTimeline(sheet: CallSheetData): TimelineEntry[] {
    const entries: TimelineEntry[] = [];

    if (sheet.general_call_time) {
      entries.push(
        new TimelineEntry({
          time: sheet.general_call_time,
          kind: 'general',
          title: 'General Crew Call',
          subtitle: sheet.location || 'Location TBD',
        })
      );
    }

    for (const member of sheet.cast) {
      entries.push(
        new TimelineEntry({
          time: member.call_time,
          kind: 'cast',
          title: `${member.name} (${member.character})`,
          subtitle: 'Cast Call',
          item_id: member.id,
        })
      );
    }

    for (const scene of sheet.scenes) {
      entries.push(
        new TimelineEntry({
          time: scene.time,
          kind: 'scene',
          title: `Scene ${scene.scene_number}`,
          subtitle: scene.description,
          item_id: scene.id,
        })
      );
    }

    const kindOrder: Record<TimelineEntry['kind'], number> = {
      general: 0,
      cast: 1,
      scene: 2,
    };

    return entries.sort(
      (a, b) =>
        a.time.localeCompare(b.time) ||
        kindOrder[a.kind] - kindOrder[b.kind] ||
        a.title.localeCompare(b.title)
    );
  }

  parsePlainText(text: string): ParseResult {
    const scenes: Scene[] = [];
    const cast: CastMember[] = [];
    const unparsedLines: string[] = [];
    let autoSceneCounter = 1;

    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;

      const timeMatch = TIME_RE.exec(line);
      if (!timeMatch) {
        unparsedLines.push(line);
        continue;
      }

      const hhmm = this.normalizeTime(timeMatch[1], timeMatch[2], timeMatch[3]);
      if (!hhmm) {
        unparsedLines.push(line);
        continue;
      }

      let withoutTime = (
        line.slice(0, timeMatch.index) +
        ' ' +
        line.slice(timeMatch.index + timeMatch[0].length)
      ).trim();
      withoutTime = withoutTime
        .replace(/^[\s\-:|–—]+|[\s\-:|–—]+$/g, '')
        .replace(/\(\s*\)/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim();

      const isCastHint = /^cast\s*[:-]\s*/i.test(withoutTime);
      if (isCastHint) {
        withoutTime = withoutTime.replace(/^cast\s*[:-]\s*/i, '').trim();
      }

      const parensMatch = CAST_PARENS_RE.exec(withoutTime);
      const asMatch = CAST_AS_RE.exec(withoutTime);
      const sceneMatch = SCENE_PREFIX_RE.exec(withoutTime);

      if ((isCastHint || parensMatch || asMatch) && !sceneMatch) {
        let name = withoutTime;
        let character = 'Cast';
        if (parensMatch) {
          name = parensMatch[1].trim();
          character = parensMatch[2].trim();
        } else if (asMatch) {
          name = asMatch[1].trim();
          character = asMatch[2].trim();
        }
        name = name.replace(/[\s\-:|]+$/g, '').trim();
        character = character.replace(/^[\s\-:|]+/g, '').trim();
        if (name && character) {
          cast.push(
            new CastMember({
              id: this.shortId(),
              name: name.slice(0, 80),
              character: character.slice(0, 80),
              call_time: hhmm,
            })
          );
          continue;
        }
      }

      let sceneNum = String(autoSceneCounter);
      let desc = withoutTime;
      if (sceneMatch) {
        sceneNum = sceneMatch[1].trim();
        desc = withoutTime
          .slice(sceneMatch[0].length)
          .replace(/^[\s\-:|–—]+/, '')
          .trim();
      } else {
        autoSceneCounter += 1;
      }

      if (!desc) {
        unparsedLines.push(line);
        continue;
      }

      scenes.push(
        new Scene({
          id: this.shortId(),
          scene_number: sceneNum.slice(0, 32),
          description: desc.slice(0, 240),
          time: hhmm,
        })
      );
    }

    return new ParseResult({ scenes, cast, unparsedLines });
  }

  encodeSheetToParam(sheet: CallSheetData): string {
    const json = JSON.stringify(sheet);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  decodeSheetFromParam(param: string): CallSheetData | null {
    try {
      const base64 = param.replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
      const binary = atob(padded);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      const json = new TextDecoder().decode(bytes);
      const parsed = JSON.parse(json);
      if (!parsed || typeof parsed !== 'object') {
        return null;
      }
      return this.normalizeSheet(new CallSheetData(parsed));
    } catch {
      return null;
    }
  }

  formatCallSheetText(sheet: CallSheetData): string {
    const timeline = this.buildTimeline(sheet);
    const lines = [
      `CALL SHEET: ${sheet.title || 'Untitled Shoot'}`,
      `Date: ${sheet.shoot_date || 'Not set'}`,
      `Location: ${sheet.location || 'Not set'}`,
      `General Call: ${sheet.general_call_time || 'Not set'}`,
      '',
      'SCHEDULE (TIME ORDER)',
      '---------------------',
      ...timeline.map(
        (entry) =>
          `${entry.time}  [${entry.kind.toUpperCase()}]  ${entry.title} — ${entry.subtitle}`
      ),
    ];
    return lines.join('\n');
  }

  shortId(): string {
    return Math.random().toString(36).slice(2, 10);
  }

  private normalizeTime(hourStr: string, minStr: string, ampm?: string): string | null {
    let hour = Number.parseInt(hourStr, 10);
    const minute = Number.parseInt(minStr, 10);
    if (Number.isNaN(hour) || Number.isNaN(minute) || minute > 59) {
      return null;
    }
    if (ampm) {
      const lower = ampm.toLowerCase();
      if (hour < 1 || hour > 12) return null;
      if (lower === 'pm' && hour !== 12) hour += 12;
      if (lower === 'am' && hour === 12) hour = 0;
    } else if (hour > 23) {
      return null;
    }
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }
}
