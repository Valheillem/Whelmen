export class DuelHistory {
    constructor(scene) {
        this.scene = scene;
        this.titleText = null;
    }

    setVisible(visible) {
        if (this.titleBg) this.titleBg.setVisible(visible);
        if (this.titleText) this.titleText.setVisible(visible);
        if (this.scene.logContainer) this.scene.logContainer.setVisible(visible);
    }



    drawActionLog() {
        const h = this.scene.scale.height;
        const boxX = 12;
        const boxY = h - 208;
        const boxW = 356;
        const boxH = 196;
        this.boxBounds = { x: boxX, y: boxY, w: boxW, h: boxH };

        // Chronicle header tab
        this.titleBg = this.scene.add.graphics();
        this.titleBg.fillStyle(0x241811, 0.96);
        this.titleBg.fillRoundedRect(boxX + 8, boxY - 26, 152, 26, { tl: 6, tr: 6, bl: 0, br: 0 });
        this.titleBg.lineStyle(2.5, 0x161010, 1);
        this.titleBg.strokeRoundedRect(boxX + 8, boxY - 26, 152, 26, { tl: 6, tr: 6, bl: 0, br: 0 });
        this.titleBg.lineStyle(1, 0xd4af37, 0.7);
        this.titleBg.strokeRoundedRect(boxX + 11, boxY - 23, 146, 22, { tl: 4, tr: 4, bl: 0, br: 0 });

        this.titleText = this.scene.add.text(boxX + 84, boxY - 13, 'CHRONICLE', {
            fontFamily: '"Cinzel", serif',
            fontSize: '12px',
            fontWeight: '800',
            color: '#ffdd77',
            letterSpacing: 1.8
        }).setOrigin(0.5);

        this.scene.allLogTextLines = [];
        this.scene.logContainer = this.scene.add.container(boxX, boxY);

        // Inked leatherbound chronicle ledger backing
        const logBg = this.scene.add.graphics();
        logBg.fillStyle(0x1c130d, 0.93);
        logBg.fillRoundedRect(0, 0, boxW, boxH, 8);
        logBg.lineStyle(3.5, 0x161010, 1);
        logBg.strokeRoundedRect(0, 0, boxW, boxH, 8);
        logBg.lineStyle(1.2, 0xd4af37, 0.72);
        logBg.strokeRoundedRect(4, 4, boxW - 8, boxH - 8, 6);
        // Brass corner studs
        logBg.fillStyle(0xd4af37, 0.85);
        logBg.fillCircle(9, 9, 1.8);
        logBg.fillCircle(boxW - 9, 9, 1.8);
        logBg.fillCircle(9, boxH - 9, 1.8);
        logBg.fillCircle(boxW - 9, boxH - 9, 1.8);
        this.scene.logContainer.add(logBg);

        // Scrolling container for log lines
        this.scene.logScrollContainer = this.scene.add.container(0, 0);
        this.scene.logContainer.add(this.scene.logScrollContainer);

        // Mask to restrict visible area to the inside of the chronicle box
        const maskShape = this.scene.make.graphics();
        maskShape.fillStyle(0xffffff);
        maskShape.fillRoundedRect(boxX + 10, boxY + 10, boxW - 26, boxH - 20, 6);
        const mask = maskShape.createGeometryMask();
        this.scene.logScrollContainer.setMask(mask);

        // Scrollbar track and handle graphics
        this.scene.logScrollbarGraphics = this.scene.add.graphics();
        this.scene.logContainer.add(this.scene.logScrollbarGraphics);

        // Setup global pointer listeners for drag-scrolling and scrollbar dragging
        this.scene.isDraggingHistory = false;
        this.scene.isDraggingScrollbar = false;
        this.scene.dragStartY = 0;
        this.scene.dragStartScrollY = 0;

        // Mouse wheel scrolling (using actual bottom-left box bounds)
        this.scene.input.on('wheel', (pointer, gameObjects, deltaX, deltaY, deltaZ) => {
            const relativeX = pointer.x - boxX;
            const relativeY = pointer.y - boxY;
            if (relativeX >= 0 && relativeX <= boxW && relativeY >= 0 && relativeY <= boxH) {
                this.scrollDuelHistory(deltaY);
            }
        });

        this.scene.input.on('pointerdown', (pointer) => {
            const relativeX = pointer.x - boxX;
            const relativeY = pointer.y - boxY;

            if (relativeX >= 0 && relativeX <= boxW && relativeY >= 0 && relativeY <= boxH) {
                if (relativeX >= boxW - 22 && relativeX <= boxW - 4 && relativeY >= 10 && relativeY <= boxH - 10) {
                    const totalHeight = this.getLogTotalHeight();
                    const viewportHeight = 176;
                    if (totalHeight > viewportHeight) {
                        this.scene.isDraggingScrollbar = true;
                        const handleHeight = Math.max(26, (viewportHeight / totalHeight) * viewportHeight);
                        this.scrollHistoryByScrollbarY(relativeY, handleHeight);
                    }
                } else {
                    this.scene.isDraggingHistory = true;
                    this.scene.dragStartY = pointer.y;
                    this.scene.dragStartScrollY = this.scene.logScrollContainer.y;
                }
            }
        });

        this.scene.input.on('pointermove', (pointer) => {
            if (this.scene.isDraggingScrollbar) {
                const relativeY = pointer.y - boxY;
                const totalHeight = this.getLogTotalHeight();
                const viewportHeight = 176;
                const handleHeight = Math.max(26, (viewportHeight / totalHeight) * viewportHeight);
                this.scrollHistoryByScrollbarY(relativeY, handleHeight);
            } else if (this.scene.isDraggingHistory) {
                const deltaY = pointer.y - this.scene.dragStartY;
                this.scrollDuelHistoryTo(this.scene.dragStartScrollY + deltaY);
            }
        });

        this.scene.input.on('pointerup', () => {
            this.scene.isDraggingHistory = false;
            this.scene.isDraggingScrollbar = false;
        });
    }



    logMessage(msg) {
        console.log(`[Whelmen] ${msg}`);

        // Safety: if log UI not ready yet, just console log
        if (!this.scene.allLogTextLines || !this.scene.logScrollContainer) return;

        // Keep a maximum of 150 messages in history to prevent any massive memory build-up over long play sessions
        if (this.scene.allLogTextLines.length >= 150) {
            const old = this.scene.allLogTextLines.shift();
            const shiftY = old.height + 6;
            old.destroy();
            this.scene.allLogTextLines.forEach(line => {
                line.y -= shiftY;
            });
        }

        // Add new (warm parchment palette)
        const color = msg.includes('VICTORY') ? '#ffdd77' :
                      msg.includes('DEFEAT') ? '#ff645c' :
                      msg.includes('Reaction') ? '#d4b3ff' :
                      msg.includes('---') ? '#d4af37' : '#ece0cc';

        let targetY = 14;
        if (this.scene.allLogTextLines.length > 0) {
            const lastLine = this.scene.allLogTextLines[this.scene.allLogTextLines.length - 1];
            targetY = lastLine.y + lastLine.height + 6;
        }

        const textLine = this.scene.add.text(14, targetY, msg, {
            fontFamily: '"Inter", sans-serif',
            fontSize: '14px',
            color: color,
            wordWrap: { width: 314 }
        });

        // Make interactive for hovering spell details
        textLine.setInteractive();
        textLine.originalColor = color;
        textLine.on('pointerover', (pointer) => {
            const spell = this.scene.findSpellInMessage(msg);
            if (spell) {
                textLine.setColor('#ffffff');
                const isAI = msg.toLowerCase().includes('ai') || msg.toLowerCase().includes('opponent');
                this.showLogTooltip(spell, isAI);
            }
        });
        textLine.on('pointerout', () => {
            textLine.setColor(textLine.originalColor);
            this.hideLogTooltip();
        });

        this.scene.logScrollContainer.add(textLine);
        this.scene.allLogTextLines.push(textLine);

        // Auto-scroll to the bottom when a new message is added
        const totalHeight = this.getLogTotalHeight();
        const viewportHeight = 180;
        if (totalHeight > viewportHeight) {
            this.scene.logScrollContainer.y = viewportHeight - totalHeight;
        } else {
            this.scene.logScrollContainer.y = 0;
        }
        this.updateScrollbar();
    }



    showLogTooltip(spell, isAI) {
        this.scene.updatePanelVisuals(isAI, spell);
    }



    hideLogTooltip() {
        if (this.scene.incomingSpellPanel) this.scene.incomingSpellPanel.setVisible(false);
        if (this.scene.primedSpellPanel) this.scene.primedSpellPanel.setVisible(false);
        this.scene.updateComboPreview();
    }



    getLogTotalHeight() {
        if (!this.scene.allLogTextLines || this.scene.allLogTextLines.length === 0) return 0;
        const lastLine = this.scene.allLogTextLines[this.scene.allLogTextLines.length - 1];
        return lastLine.y + lastLine.height + 15;
    }



    scrollHistoryByScrollbarY(relativeY, handleHeight) {
        const viewportHeight = 176;
        const totalHeight = this.getLogTotalHeight();
        const trackHeight = 176;
        
        const minHandleY = 10;
        const maxHandleTravel = Math.max(1, trackHeight - handleHeight);
        
        let targetHandleY = relativeY - handleHeight / 2;
        if (targetHandleY < minHandleY) targetHandleY = minHandleY;
        if (targetHandleY > minHandleY + maxHandleTravel) targetHandleY = minHandleY + maxHandleTravel;
        
        const scrollRatio = (targetHandleY - minHandleY) / maxHandleTravel;
        const maxScroll = viewportHeight - totalHeight;
        
        this.scene.logScrollContainer.y = scrollRatio * maxScroll;
        this.updateScrollbar();
    }



    scrollDuelHistoryTo(targetY) {
        if (!this.scene.logScrollContainer || !this.scene.allLogTextLines || this.scene.allLogTextLines.length === 0) return;
        
        const viewportHeight = 176;
        const totalHeight = this.getLogTotalHeight();
        
        if (totalHeight <= viewportHeight) {
            this.scene.logScrollContainer.y = 0;
            this.updateScrollbar();
            return;
        }
        
        const minY = viewportHeight - totalHeight;
        const maxY = 0;
        
        if (targetY < minY) targetY = minY;
        if (targetY > maxY) targetY = maxY;
        
        this.scene.logScrollContainer.y = targetY;
        this.updateScrollbar();
    }



    scrollDuelHistory(deltaY) {
        if (!this.scene.logScrollContainer || !this.scene.allLogTextLines || this.scene.allLogTextLines.length === 0) return;
        
        const scrollAmount = -Math.sign(deltaY) * 26;
        this.scrollDuelHistoryTo(this.scene.logScrollContainer.y + scrollAmount);
    }



    updateScrollbar() {
        if (!this.scene.logScrollbarGraphics) return;
        
        this.scene.logScrollbarGraphics.clear();
        
        const viewportHeight = 176;
        const trackHeight = 176;
        const totalHeight = this.getLogTotalHeight();
        
        if (totalHeight <= viewportHeight) return;
        
        const handleHeight = Math.max(26, (viewportHeight / totalHeight) * trackHeight);
        const maxScroll = viewportHeight - totalHeight;
        const scrollRatio = maxScroll === 0 ? 0 : (this.scene.logScrollContainer.y / maxScroll);
        
        const maxHandleTravel = Math.max(1, trackHeight - handleHeight);
        const handleY = 10 + scrollRatio * maxHandleTravel;
        
        // Recessed track inside the 196px tall ledger box
        this.scene.logScrollbarGraphics.fillStyle(0x120c08, 0.75);
        this.scene.logScrollbarGraphics.fillRoundedRect(338, 10, 7, trackHeight, 3);
        
        // Burnished brass scroll handle
        this.scene.logScrollbarGraphics.fillStyle(0xd4af37, 0.85);
        this.scene.logScrollbarGraphics.lineStyle(1, 0x161010, 1);
        this.scene.logScrollbarGraphics.fillRoundedRect(338, handleY, 7, handleHeight, 3);
        this.scene.logScrollbarGraphics.strokeRoundedRect(338, handleY, 7, handleHeight, 3);
    }

}
