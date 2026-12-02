export class GameOverScreen {
    constructor(scene) {
        this.scene = scene;
    }

    drawGrimoireButton(cx, cy, btnW, btnH, label, onClick, accentHex = 0xd4af37, accentStr = '#ffdd77') {
        const bg = this.scene.add.graphics().setDepth(301);
        const txt = this.scene.add.text(cx, cy, label, {
            fontFamily: '"Cinzel", serif',
            fontSize: '17px',
            fontWeight: '800',
            color: '#f4ebd8',
            letterSpacing: 1.5
        }).setOrigin(0.5).setDepth(302);

        const draw = (fill, inner, textCol) => {
            bg.clear();
            bg.fillStyle(fill, 0.96);
            bg.fillRoundedRect(cx - btnW / 2, cy - btnH / 2, btnW, btnH, 7);
            bg.lineStyle(3, 0x161010, 1);
            bg.strokeRoundedRect(cx - btnW / 2, cy - btnH / 2, btnW, btnH, 7);
            bg.lineStyle(1.5, inner, 0.9);
            bg.strokeRoundedRect(cx - btnW / 2 + 4, cy - btnH / 2 + 4, btnW - 8, btnH - 8, 4);
            bg.fillStyle(inner, 0.9);
            bg.fillCircle(cx - btnW / 2 + 9, cy - btnH / 2 + 9, 2);
            bg.fillCircle(cx + btnW / 2 - 9, cy - btnH / 2 + 9, 2);
            bg.fillCircle(cx - btnW / 2 + 9, cy + btnH / 2 - 9, 2);
            bg.fillCircle(cx + btnW / 2 - 9, cy + btnH / 2 - 9, 2);
            txt.setColor(textCol);
        };

        draw(0x241811, 0x8f7142, '#f4ebd8');

        const zone = this.scene.add.zone(cx, cy, btnW, btnH)
            .setInteractive({ useHandCursor: true })
            .setDepth(303);
        zone.on('pointerover', () => {
            draw(0x3b2718, accentHex, accentStr);
            this.scene.playSound('click');
        });
        zone.on('pointerout', () => {
            draw(0x241811, 0x8f7142, '#f4ebd8');
        });
        zone.on('pointerdown', onClick);
    }

    showGameOver(outcome) {
        const w = this.scene.scale.width;
        const h = this.scene.scale.height;
        const isVictory = outcome === 'VICTORY';

        this.scene.playSound(isVictory ? 'shield' : 'hit');

        // Soft backdrop dim + leatherbound grimoire plaque
        const overG = this.scene.add.graphics().setDepth(300);
        overG.fillStyle(0x120b07, 0.55);
        overG.fillRect(0, 0, w, h);

        const px = w / 2 - 260;
        const py = h / 2 - 170;
        const pw = 520;
        const ph = 310;
        const frameColor = isVictory ? 0xd4af37 : 0xdf1b2d;

        overG.fillStyle(0x1e140e, 0.97);
        overG.fillRoundedRect(px, py, pw, ph, 12);
        overG.lineStyle(4, 0x161010, 1);
        overG.strokeRoundedRect(px, py, pw, ph, 12);
        overG.lineStyle(2, frameColor, 0.92);
        overG.strokeRoundedRect(px + 6, py + 6, pw - 12, ph - 12, 8);
        overG.fillStyle(frameColor, 0.95);
        overG.fillCircle(px + 14, py + 14, 3);
        overG.fillCircle(px + pw - 14, py + 14, 3);
        overG.fillCircle(px + 14, py + ph - 14, 3);
        overG.fillCircle(px + pw - 14, py + ph - 14, 3);

        this.scene.add.text(w / 2, h / 2 - 96, outcome, {
            fontFamily: '"Cinzel", serif',
            fontSize: '50px',
            fontWeight: '800',
            color: isVictory ? '#ffdd77' : '#ff645c',
            stroke: '#161010',
            strokeThickness: 5,
            letterSpacing: 4
        }).setOrigin(0.5).setDepth(301);

        const victoryMsg = this.scene.mode === 'online'
            ? 'You mastered the Cycle and bested your rival.'
            : 'You out-cycled the elemental master.';
        const defeatMsg = this.scene.mode === 'online'
            ? 'Your rival proved stronger in the Cycle...'
            : 'Your mana has dissolved back into the aether...';

        this.scene.add.text(w / 2, h / 2 - 22, isVictory ? victoryMsg : defeatMsg, {
            fontFamily: '"Inter", sans-serif',
            fontSize: '16px',
            color: '#dfd0b8',
            align: 'center'
        }).setOrigin(0.5).setDepth(301);

        if (this.scene.mode === 'online') {
            this.drawGrimoireButton(w / 2, h / 2 + 56, 240, 50, 'RETURN TO MENU', () => {
                this.scene.cleanupOnline();
                this.scene.scene.start('Start');
            });
        } else {
            this.drawGrimoireButton(w / 2 - 120, h / 2 + 56, 210, 50, 'REMATCH', () => {
                this.scene.scene.restart();
            }, 0xffdd77, '#ffdd77');
            this.drawGrimoireButton(w / 2 + 120, h / 2 + 56, 210, 50, 'MAIN MENU', () => {
                this.scene.scene.start('Start');
            }, 0xd4af37, '#ffdd77');
        }
    }

    showDisconnectOverlay() {
        const w = this.scene.scale.width;
        const h = this.scene.scale.height;

        this.scene.phase = 'gameover';
        this.scene.enablePlayerControls(false);

        const bg = this.scene.add.graphics().setDepth(300);
        bg.fillStyle(0x120b07, 0.55);
        bg.fillRect(0, 0, w, h);

        const px = w / 2 - 260;
        const py = h / 2 - 110;
        const pw = 520;
        const ph = 220;

        bg.fillStyle(0x1e140e, 0.97);
        bg.fillRoundedRect(px, py, pw, ph, 12);
        bg.lineStyle(4, 0x161010, 1);
        bg.strokeRoundedRect(px, py, pw, ph, 12);
        bg.lineStyle(2, 0xd4af37, 0.9);
        bg.strokeRoundedRect(px + 6, py + 6, pw - 12, ph - 12, 8);

        this.scene.add.text(w / 2, h / 2 - 42, 'OPPONENT DISCONNECTED', {
            fontFamily: '"Cinzel", serif',
            fontSize: '26px',
            fontWeight: '800',
            color: '#ffdd77',
            stroke: '#161010',
            strokeThickness: 4,
            letterSpacing: 1.5
        }).setOrigin(0.5).setDepth(301);

        this.drawGrimoireButton(w / 2, h / 2 + 42, 240, 50, 'RETURN TO MENU', () => {
            this.scene.cleanupOnline();
            this.scene.scene.start('Start');
        });
    }
}
