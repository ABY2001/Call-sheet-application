import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CallSheetData, CastMember, Scene, TimelineEntry } from './models/call-sheet.model';
import { CallSheetService } from './services/call-sheet.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit {
  private readonly store = inject(CallSheetService);

  readonly sheet = signal<CallSheetData>(this.store.createBlankSheet());
  readonly error = signal<string | null>(null);
  readonly toast = signal<string | null>(null);
  readonly isSharedView = signal<boolean>(false);

  readonly editMode = signal<boolean>(true);
  readonly filterKind = signal<'all' | 'scene' | 'cast'>('all');
  readonly showParser = signal<boolean>(false);

  // Header form fields
  headerTitle = '';
  headerDate = '';
  headerLocation = '';
  headerGeneralCall = '';

  // Scene form fields
  sceneNumber = '';
  sceneDescription = '';
  sceneTime = '';

  // Cast form fields
  castName = '';
  castCharacter = '';
  castCallTime = '';

  // Plain-text parser
  parserText = '';
  parserUnparsed = signal<string[]>([]);

  readonly timeline = computed<TimelineEntry[]>(() =>
    this.store.buildTimeline(this.sheet())
  );

  readonly filteredTimeline = computed<TimelineEntry[]>(() => {
    const kind = this.filterKind();
    const all = this.timeline();
    return kind === 'all' ? all : all.filter((item) => item.kind === kind);
  });

  ngOnInit(): void {
    this.clearInputs();

    const params = new URLSearchParams(window.location.search);
    const sharedParam = params.get('d');
    const viewParam = params.get('view');

    if (viewParam === 'sheet') {
      this.editMode.set(false);
    }

    if (sharedParam) {
      const decoded = this.store.decodeSheetFromParam(sharedParam);
      if (decoded) {
        this.isSharedView.set(true);
        this.editMode.set(viewParam !== 'edit');
        this.applySheet(decoded, false);
        return;
      }
    }

    const saved = this.store.loadFromStorage();
    if (saved) {
      this.applySheet(saved, false);
    } else {
      this.applySheet(this.store.createBlankSheet(), false);
    }
  }

  createBlankSheet(): void {
    this.isSharedView.set(false);
    this.store.clearStorage();
    this.clearInputs();
    this.applySheet(this.store.createBlankSheet(), false);
    this.editMode.set(true);
    this.showToast('Cleared call sheet');
  }

  saveHeader(): void {
    if (!this.headerDate || !this.headerLocation.trim() || !this.headerGeneralCall) {
      this.error.set('Date, location, and general call time are required.');
      return;
    }

    this.error.set(null);
    const next: CallSheetData = {
      ...this.sheet(),
      title: this.headerTitle.trim() || 'Untitled Shoot',
      shoot_date: this.headerDate,
      location: this.headerLocation.trim(),
      general_call_time: this.headerGeneralCall,
    };
    this.applySheet(next, true);
    this.showToast('Shoot day saved');
  }

  addScene(): void {
    if (!this.sceneNumber.trim() || !this.sceneDescription.trim() || !this.sceneTime) {
      this.error.set('Enter scene number, description, and time.');
      return;
    }

    this.error.set(null);
    const current = this.sheet();
    const newScene = new Scene({
      id: this.store.shortId(),
      scene_number: this.sceneNumber.trim(),
      description: this.sceneDescription.trim(),
      time: this.sceneTime,
    });
    const next = this.store.normalizeSheet(
      new CallSheetData({
        ...current,
        scenes: [...current.scenes, newScene],
      })
    );

    this.sceneNumber = '';
    this.sceneDescription = '';
    this.sceneTime = '';
    this.applySheet(next, true);
    this.showToast('Scene added');
  }

  addCast(): void {
    if (!this.castName.trim() || !this.castCharacter.trim() || !this.castCallTime) {
      this.error.set('Enter actor name, character, and call time.');
      return;
    }

    this.error.set(null);
    const current = this.sheet();
    const newCast = new CastMember({
      id: this.store.shortId(),
      name: this.castName.trim(),
      character: this.castCharacter.trim(),
      call_time: this.castCallTime,
    });
    const next = this.store.normalizeSheet(
      new CallSheetData({
        ...current,
        cast: [...current.cast, newCast],
      })
    );

    this.castName = '';
    this.castCharacter = '';
    this.castCallTime = '';
    this.applySheet(next, true);
    this.showToast('Cast member added');
  }

  removeTimelineItem(entry: TimelineEntry): void {
    if (!entry.item_id) return;
    const current = this.sheet();
    const next: CallSheetData = {
      ...current,
      scenes:
        entry.kind === 'scene'
          ? current.scenes.filter((s) => s.id !== entry.item_id)
          : current.scenes,
      cast:
        entry.kind === 'cast'
          ? current.cast.filter((c) => c.id !== entry.item_id)
          : current.cast,
    };
    this.applySheet(next, true);
  }

  parseQuickText(): void {
    if (!this.parserText.trim()) return;
    this.error.set(null);
    const parsed = this.store.parsePlainText(this.parserText);
    this.parserUnparsed.set(parsed.unparsedLines);

    if (parsed.scenes.length || parsed.cast.length) {
      const current = this.sheet();
      const next = this.store.normalizeSheet({
        ...current,
        scenes: [...current.scenes, ...parsed.scenes],
        cast: [...current.cast, ...parsed.cast],
      });
      this.parserText = '';
      this.applySheet(next, true);
      this.showToast(
        `Added ${parsed.scenes.length} scene(s) & ${parsed.cast.length} cast`
      );
    } else {
      this.error.set('No lines with a recognizable time (e.g. 08:30) were found.');
    }
  }

  copyShareLink(): void {
    const encoded = this.store.encodeSheetToParam(this.sheet());
    const shareUrl = `${window.location.origin}${window.location.pathname}?d=${encoded}&view=sheet`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareUrl).then(() => {
        this.showToast('Shareable phone link copied!');
      });
    } else {
      this.showToast('Copy URL from address bar');
    }
  }

  downloadTxt(): void {
    const current = this.sheet();
    const content = this.store.formatCallSheetText(current);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `call-sheet-${current.shoot_date || 'shoot'}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
    this.showToast('Downloaded .txt call sheet');
  }

  printSheet(): void {
    window.print();
  }

  formatDate(isoDate: string): string {
    if (!isoDate) return '';
    const parsed = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return parsed.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  private clearInputs(): void {
    this.headerTitle = '';
    this.headerDate = '';
    this.headerLocation = '';
    this.headerGeneralCall = '';
    this.sceneNumber = '';
    this.sceneDescription = '';
    this.sceneTime = '';
    this.castName = '';
    this.castCharacter = '';
    this.castCallTime = '';
    this.parserText = '';
    this.parserUnparsed.set([]);
  }

  private applySheet(data: CallSheetData, persist: boolean): void {
    const normalized = this.store.normalizeSheet(data);
    this.sheet.set(normalized);

    if (persist) {
      this.store.saveToStorage(normalized);
      if (window.location.search.includes('d=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }

  private showToast(message: string): void {
    this.toast.set(message);
    setTimeout(() => {
      if (this.toast() === message) {
        this.toast.set(null);
      }
    }, 2600);
  }
}
