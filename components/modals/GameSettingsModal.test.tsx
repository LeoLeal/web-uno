import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { GameSettingsModal } from './GameSettingsModal';
import { BoardSettings } from '@/components/game/BoardSettings';
import { DEFAULT_SETTINGS, GameSettings } from '@/lib/game/settings';
import infoTooltipStyles from '../ui/InfoTooltip.module.css';

// Mock HTMLDialogElement methods for jsdom
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});

describe('GameSettingsModal', () => {
  const defaultProps = {
    onClose: vi.fn(),
    currentSettings: DEFAULT_SETTINGS,
    onSave: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('rendering', () => {
    it('should render modal with title', () => {
      render(<GameSettingsModal {...defaultProps} />);

      expect(screen.getByText('Game Settings')).toBeInTheDocument();
    });

    it('should render Deal section', () => {
      render(<GameSettingsModal {...defaultProps} />);

      expect(screen.getByText('Deal')).toBeInTheDocument();
      expect(screen.getByText('Starting Hand Size')).toBeInTheDocument();
      expect(screen.getByText('Score Limit')).toBeInTheDocument();
    });

    it('should render House Rules section', () => {
      render(<GameSettingsModal {...defaultProps} />);

      expect(screen.getByText('House Rules')).toBeInTheDocument();
      expect(screen.getByText('Draw Stacking')).toBeInTheDocument();
      expect(screen.getByText('Jump-In')).toBeInTheDocument();
      expect(screen.getByText('Zero Swap')).toBeInTheDocument();
      expect(screen.getByText('Seven Swap')).toBeInTheDocument();
      expect(screen.getByText('Force Play')).toBeInTheDocument();
      expect(screen.getByText('Multiple Card Play')).toBeInTheDocument();
    });

    it('should render hand size options', () => {
      render(<GameSettingsModal {...defaultProps} />);

      expect(screen.getByRole('radio', { name: '5' })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: '7' })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: '10' })).toBeInTheDocument();
    });

    it('should render score mode options with Single Round and infinity', () => {
      render(<GameSettingsModal {...defaultProps} />);

      expect(screen.getByRole('radio', { name: 'Single Round' })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: '100' })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: '200' })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: '300' })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: '500' })).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: '∞' })).toBeInTheDocument();
    });

    it('should render action buttons', () => {
      render(<GameSettingsModal {...defaultProps} />);

      expect(screen.getByText('Reset to Defaults')).toBeInTheDocument();
      expect(screen.getByText('Save Settings')).toBeInTheDocument();
    });
  });

  describe('current values', () => {
    it('should show current hand size as selected', () => {
      render(<GameSettingsModal {...defaultProps} />);

      expect(screen.getByRole('radio', { name: '7' })).toHaveAttribute('aria-checked', 'true');
    });

    it('should show current score limit as selected', () => {
      render(<GameSettingsModal {...defaultProps} />);

      // Default is null (Single Round)
      expect(screen.getByRole('radio', { name: 'Single Round' })).toHaveAttribute('aria-checked', 'true');
    });

    it('should reflect non-default settings', () => {
      const customSettings: GameSettings = {
        ...DEFAULT_SETTINGS,
        startingHandSize: 10,
        scoreLimit: 500,
        drawStacking: true,
      };

      render(<GameSettingsModal {...defaultProps} currentSettings={customSettings} />);

      expect(screen.getByRole('radio', { name: '10' })).toHaveAttribute('aria-checked', 'true');
      expect(screen.getByRole('radio', { name: '500' })).toHaveAttribute('aria-checked', 'true');
      expect(document.getElementById('setting-drawStacking')).toHaveAttribute(
        'aria-checked',
        'true'
      );
    });
  });

  describe('editing settings', () => {
    it('should update hand size when clicking option', () => {
      render(<GameSettingsModal {...defaultProps} />);

      fireEvent.click(screen.getByRole('radio', { name: '5' }));

      expect(screen.getByRole('radio', { name: '5' })).toHaveAttribute('aria-checked', 'true');
      expect(screen.getByRole('radio', { name: '7' })).toHaveAttribute('aria-checked', 'false');
    });

    it('should update score limit when clicking option', () => {
      render(<GameSettingsModal {...defaultProps} />);

      fireEvent.click(screen.getByRole('radio', { name: '200' }));

      expect(screen.getByRole('radio', { name: '200' })).toHaveAttribute('aria-checked', 'true');
      expect(screen.getByRole('radio', { name: 'Single Round' })).toHaveAttribute('aria-checked', 'false');
    });

    it('should support selecting infinity mode independently from single round', () => {
      render(<GameSettingsModal {...defaultProps} />);

      fireEvent.click(screen.getByRole('radio', { name: '∞' }));

      expect(screen.getByRole('radio', { name: '∞' })).toHaveAttribute('aria-checked', 'true');
      expect(screen.getByRole('radio', { name: 'Single Round' })).toHaveAttribute('aria-checked', 'false');
    });

    it('should toggle boolean setting when clicking switch', () => {
      render(<GameSettingsModal {...defaultProps} />);

      const toggle = document.getElementById('setting-drawStacking') as HTMLElement;
      expect(toggle).toHaveAttribute('aria-checked', 'false');

      expect(toggle).toBeEnabled();
      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-checked', 'true');
      const forcePlayToggle = screen.getByRole('switch', { name: /force play/i });
      expect(forcePlayToggle).toHaveAttribute('aria-checked', 'false');
      fireEvent.click(forcePlayToggle);
      expect(forcePlayToggle).toHaveAttribute('aria-checked', 'true');
    });
  });

  describe('save', () => {
    it.each([
      ['Seven Swap', 'sevenSwap', /must swap your remaining hand/],
      ['Zero Swap', 'zeroSwap', /passes their remaining hand to the next player in the direction of play/],
    ] as const)('saves %s independently and explains the same rule on the board', (label, key, description) => {
      const view = render(<GameSettingsModal {...defaultProps} />);
      const toggle = screen.getByRole('switch', { name: new RegExp(label) });
      expect(toggle).toBeEnabled();
      expect(toggle).not.toBeChecked();
      expect(screen.getByText(label).closest('label')).not.toHaveTextContent('Coming soon');
      const help = screen.getByText(description).textContent!;
      expect(help).toContain('last card, you win the round immediately');
      fireEvent.click(toggle);
      fireEvent.click(screen.getByText('Save Settings'));
      const saved = { ...DEFAULT_SETTINGS, [key]: true };
      expect(defaultProps.onSave).toHaveBeenCalledExactlyOnceWith(saved);
      view.unmount();
      const board = render(<BoardSettings settings={saved} />);
      fireEvent.click(screen.getByRole('button', { name: label }));
      expect(screen.getByRole('tooltip')).toHaveTextContent(help);
      board.rerender(<BoardSettings settings={DEFAULT_SETTINGS} />);
      expect(screen.queryByRole('button', { name: label })).toBeNull();
    });

    it('should call onSave with current draft when clicking Save', () => {
      const onSave = vi.fn();
      render(<GameSettingsModal {...defaultProps} onSave={onSave} />);

      fireEvent.click(screen.getByRole('radio', { name: '10' }));
      fireEvent.click(screen.getByRole('switch', { name: /draw stacking/i }));
      fireEvent.click(screen.getByRole('switch', { name: /force play/i }));

      // Save
      fireEvent.click(screen.getByText('Save Settings'));

      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          startingHandSize: 10,
          drawStacking: true,
          forcePlay: true,
        })
      );
    });

    it('should call onClose after saving', () => {
      const onClose = vi.fn();
      render(<GameSettingsModal {...defaultProps} onClose={onClose} />);

      fireEvent.click(screen.getByText('Save Settings'));

      expect(onClose).toHaveBeenCalled();
    });
  });

  describe('reset', () => {
    it('should reset all settings to defaults when clicking Reset', () => {
      const customSettings: GameSettings = {
        startingHandSize: 10,
        scoreLimit: 500,
        drawStacking: true,
        jumpIn: true,
        zeroSwap: true,
        sevenSwap: true,
        forcePlay: true,
        multipleCardPlay: true,
      };

      render(<GameSettingsModal {...defaultProps} currentSettings={customSettings} />);

      // Verify non-default values
      expect(screen.getByRole('radio', { name: '10' })).toHaveAttribute('aria-checked', 'true');

      // Reset
      fireEvent.click(screen.getByText('Reset to Defaults'));

      // Verify defaults
      expect(screen.getByRole('radio', { name: '7' })).toHaveAttribute('aria-checked', 'true');
      expect(screen.getByRole('radio', { name: 'Single Round' })).toHaveAttribute('aria-checked', 'true');
      expect(document.getElementById('setting-drawStacking')).toHaveAttribute(
        'aria-checked',
        'false'
      );
      expect(screen.getByRole('switch', { name: /seven swap/i })).not.toBeChecked();
      fireEvent.click(screen.getByText('Save Settings'));
      expect(defaultProps.onSave).toHaveBeenCalledWith(DEFAULT_SETTINGS);
    });
  });

  describe('close', () => {
    it('should call onClose when clicking X button', () => {
      const onClose = vi.fn();
      render(<GameSettingsModal {...defaultProps} onClose={onClose} />);

      fireEvent.click(screen.getByRole('button', { name: 'Close' }));

      expect(onClose).toHaveBeenCalled();
    });
  });

  describe('accessibility', () => {
    it('explains equal-or-higher stacking separately from the manual warning on both surfaces', () => {
      const view = render(<GameSettingsModal {...defaultProps} />);
      const lobby = screen.getByText(/Equal-or-higher stacking/).textContent;
      view.unmount();
      render(<BoardSettings settings={{ ...DEFAULT_SETTINGS, drawStacking: true }} />);
      fireEvent.click(screen.getByRole('button', { name: 'Draw Stacking' }));
      const board = screen.getByRole('tooltip').textContent;
      for (const text of [lobby, board]) {
        expect(text).toContain('Equal-or-higher stacking');
        expect(text).toContain('a +2 or +4 on a +2, and only a +4 on a +4');
        expect(text).toContain('adds to the penalty passed to the next player');
        expect(text).toContain("With Force Play enabled, you must stack if you can and automatically draw the total if you can't");
        expect(text).not.toMatch(/bluff|automatic penalty draws are disabled|tap the draw pile/i);
      }
    });

    it('should have aria-labelledby on modal', () => {
      render(<GameSettingsModal {...defaultProps} />);

      const dialog = document.querySelector('dialog');
      expect(dialog).toHaveAttribute('aria-labelledby', 'settings-modal-title');
    });

    it('should render info tooltips for all settings', () => {
      const { container } = render(<GameSettingsModal {...defaultProps} />);

      // Should have 8 tooltips (2 for discrete + 6 for boolean)
      const tooltips = container.getElementsByClassName(infoTooltipStyles.root);
      expect(tooltips.length).toBe(8);
    });
  });

  describe('house rules disabled toggles', () => {
    it('should disable toggles for unimplemented rules', () => {
      render(<GameSettingsModal {...defaultProps} />);

      // Unimplemented rules should be disabled (query by element ID)
      const unimplementedIds = [
        'setting-jumpIn',
        'setting-multipleCardPlay',
      ];
      for (const id of unimplementedIds) {
        expect(document.getElementById(id)).toBeDisabled();
      }
    });

    it('should NOT disable the Force Play toggle', () => {
      render(<GameSettingsModal {...defaultProps} />);

      const toggle = screen.getByRole('switch', { name: /force play/i });
      expect(toggle).not.toBeDisabled();
    });

    it('should show "Coming soon" label for unimplemented rules', () => {
      render(<GameSettingsModal {...defaultProps} />);

      const comingSoonLabels = screen.getAllByText('Coming soon');
      expect(comingSoonLabels).toHaveLength(2);
    });

    it('should NOT show "Coming soon" for Force Play', () => {
      render(<GameSettingsModal {...defaultProps} />);

      const forcePlayLabel = screen.getByText('Force Play');
      expect(forcePlayLabel.closest('label')?.textContent).not.toContain('Coming soon');
    });
  });
});
