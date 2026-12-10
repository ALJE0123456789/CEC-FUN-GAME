// ==========================================
// FIREBASE INITIALIZATION
// ==========================================
const firebaseConfig = {
    apiKey: "AIzaSyBpDuYfiZkzEakFX6sI53N9MYSW6iZClQg",
    authDomain: "fightkaro-leaderboard.firebaseapp.com",
    projectId: "fightkaro-leaderboard",
    storageBucket: "fightkaro-leaderboard.firebasestorage.app",
    messagingSenderId: "197264905391",
    appId: "1:197264905391:web:3d86d64f6472476272305a"
};

// Initialize Firebase
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
const db = firebase.firestore();

// ==========================================
// GLOBAL NETWORK VARIABLES
// ==========================================
let currentUser = null;
let peer = null;
let conn = null;
let isHost = false;
let roomCode = "";
//==========================================
// VIBRATION FUNCTION
function vibrateDevice(ms) {
    if (navigator.vibrate) {
        navigator.vibrate(ms);
    }
}

// ==========================================
// SCENE 0: BOOT
// ==========================================
class BootScene extends Phaser.Scene {
    constructor() { super('BootScene'); }

            preload() {
        this.load.image('background', 'assets/background.png');
        const chars = ['aadhil', 'muthalib', 'adhya', 'shifana', 'abhinanda', 'aadhiljunise'];
        chars.forEach(c => this.load.image(c, `assets/${c}.png`));

        // 👇 --- LOAD COSTUMES HERE --- 👇
        this.load.image('aadhil_1', 'assets/aadhil_1.png');
        
        // Load placeholders for others (this will trigger the 404 loaderror to make purple boxes)
        this.load.image('muthalib_1', 'assets/muthalib_1.png');
        this.load.image('adhya_1', 'assets/adhya_1.png');
        this.load.image('shifana_1', 'assets/shifana_1.png');
        this.load.image('abhinanda_1', 'assets/abhinanda_1.png');
        this.load.image('aadhiljunise_1', 'assets/aadhiljunise_1.png');
        // 👆 --------------------------- 👆

        this.load.audio('bgm_menu', 'assets/bgm_menu.mp3'); 
        this.load.audio('bgm_fight', 'assets/bgm_fight.mp3'); 
        this.load.audio('sfx_punch', 'assets/sfx_punch.mp3');
        this.load.audio('sfx_kick', 'assets/sfx_kick.mp3');
        this.load.audio('sfx_win', 'assets/sfx_win.mp3');
        this.load.audio('sfx_lose', 'assets/lose.mp3'); 
        
        chars.forEach(c => this.load.audio(`${c}_power`, `assets/${c}_power.mp3`));
        
        this.load.audio('adhya_power_1', 'assets/adhya_power_1.mp3');
        this.load.audio('adhya_power_2', 'assets/adhya_power_2.mp3');
        this.load.audio('muthalib_power_1', 'assets/muthalib_power_1.mp3');
        this.load.audio('muthalib_power_2', 'assets/muthalib_power_2.mp3');
        this.load.audio('muthalib_power_3', 'assets/muthalib_power_3.mp3');
        
        this.load.on('loaderror', (file) => {
            if (file.type === 'image') { 
                const g = this.make.graphics({x:0, y:0, add:false});
                g.fillStyle(0x4f46e5, 1); g.fillRect(0, 0, 100, 200);
                g.lineStyle(4, 0xffffff, 1); g.strokeRect(0, 0, 100, 200);
                g.generateTexture(file.key, 100, 200);
            }
        });
    }
    
        create() { 
        let savedName = null;
        try {
            savedName = localStorage.getItem('fightKaro_username');
        } catch(e) {
            console.log("Could not read localStorage");
        }

        if (savedName) {
            currentUser = savedName;
            this.scene.start('MainMenu');
        } else {
            this.scene.start('LoginScene');
        }
    }
}

// ==========================================
// NEW SCENE: USER LOGIN
// ==========================================
class LoginScene extends Phaser.Scene {
    constructor() { super('LoginScene'); }

    create() {
        this.add.image(512, 288, 'background').setDisplaySize(1024, 576);
        this.add.rectangle(512, 288, 1024, 576, 0x000000, 0.85);

        this.add.text(512, 150, 'ENTER YOUR FIGHTER NAME', { fontSize: '40px', fill: '#f1c40f', fontStyle: 'bold' }).setOrigin(0.5);

        // Create the input box
        this.inputField = this.add.dom(512, 280).createFromHTML(`
            <input type="text" id="username" placeholder="Type your name..." maxlength="12" style="
                font-size: 24px; padding: 10px; width: 300px; text-align: center; 
                border-radius: 10px; border: 3px solid #3498db; outline: none;
            ">
        `);

        let playBtn = this.add.text(512, 400, 'CONTINUE', { fontSize: '32px', fill: '#fff', backgroundColor: '#2ecc71', padding: { x: 40, y: 15 } }).setOrigin(0.5).setInteractive();
        
        playBtn.on('pointerdown', () => {
            let inputElement = document.getElementById('username');
            let enteredName = inputElement ? inputElement.value.trim().toUpperCase() : ""; // Force uppercase for DB consistency
            
            if (enteredName.length < 2) {
                enteredName = "GUEST_" + Math.floor(Math.random() * 1000); 
            }
            
            currentUser = enteredName;
            
            // 1. Save to Local Storage safely
            try {
                localStorage.setItem('fightKaro_username', enteredName);
            } catch(e) {
                console.warn("Browser blocked localStorage.");
            }

            // 2. Destroy the HTML input box so it doesn't leak to the next screen!
            this.inputField.destroy();

            // 3. Send to Firebase
            db.collection('users').doc(currentUser).set({
                username: currentUser,
                coins: firebase.firestore.FieldValue.increment(0), 
                wins: firebase.firestore.FieldValue.increment(0),
                unlocked_aadhil_1: false //   
            }, { merge: true }).then(() => {
                this.scene.start('MainMenu');
            }).catch((err) => {
                console.error("Firebase error: ", err);
                // This alert will tell you EXACTLY if your firebase rules are blocking you
                alert("Could not save to Firebase. Check your Firestore Rules! Playing offline for now.");
                this.scene.start('MainMenu'); 
            });
        });
    }
}
// ==========================================
// SCENE 1: MAIN MENU
// ==========================================
class MainMenu extends Phaser.Scene {
    constructor() { super('MainMenu'); }

    create() {
        if (this.cache.audio.exists('bgm_menu')) {
            let menuMusic = this.sound.get('bgm_menu');
            if (!menuMusic) menuMusic = this.sound.add('bgm_menu', { loop: true, volume: 0.5 });
            if (!menuMusic.isPlaying) menuMusic.play();
        }

        this.add.image(512, 288, 'background').setDisplaySize(1024, 576);
        this.add.rectangle(512, 288, 1024, 576, 0x000000, 0.7); 

               // --- DISPLAY USER INFO IMMEDIATELY ---
        this.add.text(50, 50, `👤 ${currentUser || 'Guest'}`, { fontSize: '20px', fill: '#fff', fontStyle: 'bold' });
        let coinText = this.add.text(50, 80, `🪙 0 Coins`, { fontSize: '20px', fill: '#f1c40f', fontStyle: 'bold' });

        // --- FETCH REAL COINS FROM FIREBASE ---
        if (currentUser) {
            db.collection('users').doc(currentUser).get().then(doc => {
                if (doc.exists) {
                    let coins = doc.data().coins || 0;
                    coinText.setText(`🪙 ${coins} Coins`);
                } else {
                    console.log("User document not found in database.");
                }
            }).catch(err => {
                console.error("Failed to fetch coins: ", err);
            });
        }
        
        
        this.add.text(512, 80, 'FIGHT KARO', { fontSize: '70px', fill: '#f1c40f', fontStyle: 'bold' }).setOrigin(0.5);
        this.add.text(512, 140, 'COLLEGE EDITION', { fontSize: '30px', fill: '#ecf0f1' }).setOrigin(0.5);

        // MUTE BUTTON
        let isMuted = this.sound.mute;
        let muteBtn = this.add.text(900, 50, isMuted ? '🔇 Muted' : '🔊 Sound ON', { fontSize: '20px', fill: '#fff', backgroundColor: '#333', padding: { x: 10, y: 10 } }).setOrigin(0.5).setInteractive();
        muteBtn.on('pointerdown', () => {
            this.sound.mute = !this.sound.mute;
            muteBtn.setText(this.sound.mute ? '🔇 Muted' : '🔊 Sound ON');
        });

        // LOGOUT BUTTON (For testing)
        let logoutBtn = this.add.text(900, 100, '🚪 LOGOUT', { fontSize: '16px', fill: '#fff', backgroundColor: '#e74c3c', padding: { x: 10, y: 5 } }).setOrigin(0.5).setInteractive();
        logoutBtn.on('pointerdown', () => {
            try { localStorage.removeItem('fightKaro_username'); } catch(e) {}
            currentUser = null;
            this.scene.start('BootScene'); // Restart game to trigger login
        });

        // PLAY WITH COMPUTER BUTTON
        let playAI = this.add.text(512, 250, 'PLAY WITH COMPUTER', { fontSize: '28px', fill: '#fff', backgroundColor: '#2ecc71', padding: { x: 40, y: 20 } }).setOrigin(0.5).setInteractive();
        playAI.on('pointerdown', () => { isHost = false; this.scene.start('CharSelectScene', { mode: 'ai' }); });
        playAI.on('pointerover', () => playAI.setStyle({ backgroundColor: '#27ae60' }));
        playAI.on('pointerout', () => playAI.setStyle({ backgroundColor: '#2ecc71' }));

        // PLAY ONLINE BUTTON
        let playOnline = this.add.text(512, 350, 'PLAY ONLINE (PVP)', { fontSize: '28px', fill: '#fff', backgroundColor: '#3498db', padding: { x: 40, y: 20 } }).setOrigin(0.5).setInteractive();
        playOnline.on('pointerdown', () => { this.scene.start('LobbyScene'); });
        playOnline.on('pointerover', () => playOnline.setStyle({ backgroundColor: '#2980b9' }));
        playOnline.on('pointerout', () => playOnline.setStyle({ backgroundColor: '#3498db' }));

        // LEADERBOARD BUTTON
        let leaderboardBtn = this.add.text(512, 470, '🏆 HALL OF FAME', { fontSize: '24px', fill: '#f1c40f', backgroundColor: '#333', padding: { x: 20, y: 10 } }).setOrigin(0.5).setInteractive();
        leaderboardBtn.on('pointerdown', () => { this.scene.start('LeaderboardScene'); });
        leaderboardBtn.on('pointerover', () => leaderboardBtn.setStyle({ backgroundColor: '#555' }));
        leaderboardBtn.on('pointerout', () => leaderboardBtn.setStyle({ backgroundColor: '#333' }));
    }
}

// ==========================================
// SCENE 2: MULTIPLAYER LOBBY
// ==========================================
class LobbyScene extends Phaser.Scene {
    constructor() { super('LobbyScene'); }

    create() {
        this.add.image(512, 288, 'background').setDisplaySize(1024, 576);
        this.add.rectangle(512, 288, 1024, 576, 0x000000, 0.8);
        
        this.add.text(512, 80, 'ONLINE MULTIPLAYER', { fontSize: '50px', fill: '#f1c40f', fontStyle: 'bold' }).setOrigin(0.5);

        let backBtn = this.add.text(100, 50, '⬅ BACK', { fontSize: '20px', fill: '#fff', backgroundColor: '#e74c3c', padding: { x: 15, y: 10 } }).setOrigin(0.5).setInteractive();
        backBtn.on('pointerdown', () => { this.scene.start('MainMenu'); });

        let hostBtn = this.add.text(512, 250, 'HOST A GAME', { fontSize: '30px', fill: '#fff', backgroundColor: '#2ecc71', padding: { x: 30, y: 15 } }).setOrigin(0.5).setInteractive();
        hostBtn.on('pointerdown', () => this.hostGame());

        this.add.text(512, 350, 'OR JOIN A FRIEND', { fontSize: '24px', fill: '#bdc3c7' }).setOrigin(0.5);

        let joinBtn = this.add.text(512, 430, 'JOIN GAME', { fontSize: '30px', fill: '#fff', backgroundColor: '#3498db', padding: { x: 30, y: 15 } }).setOrigin(0.5).setInteractive();
        joinBtn.on('pointerdown', () => {
            let code = prompt("Enter the Room Code from your friend (e.g., FIGHT-X7Y2B):");
            if (code) this.joinGame(code.trim().toUpperCase());
        });

        this.statusText = this.add.text(512, 520, '', { fontSize: '20px', fill: '#f1c40f', fontStyle: 'bold' }).setOrigin(0.5);
    }

    hostGame() {
        this.statusText.setText("Generating Room Code...");
        roomCode = "FIGHT-" + Math.random().toString(36).substring(2, 7).toUpperCase();
        peer = new Peer(roomCode);
        isHost = true;

        peer.on('open', (id) => {
            this.statusText.setText(`Room Code: ${roomCode} (Waiting for friend...)`);
        });

        peer.on('connection', (connection) => {
            conn = connection;
            this.statusText.setText("Friend Connected! Starting...");
            setTimeout(() => { this.scene.start('CharSelectScene', { mode: 'online' }); }, 1000);
        });
    }

    joinGame(code) {
        this.statusText.setText("Connecting... Please wait.");
        peer = new Peer(); 
        isHost = false;

        peer.on('open', () => {
            conn = peer.connect(code);
            conn.on('open', () => {
                this.statusText.setText("Connected to Host!");
                setTimeout(() => { this.scene.start('CharSelectScene', { mode: 'online' }); }, 500);
            });
            peer.on('error', (err) => {
                console.log(err);
                this.statusText.setText("Failed to connect. Check code and try again.");
            });
        });
    }
}

// ==========================================
// SCENE 3: CHARACTER SELECTION
// ==========================================
class CharSelectScene extends Phaser.Scene {
    constructor() { super('CharSelectScene'); }

    init(data) {
        this.gameMode = data.mode || 'ai'; 
        this.p1Char = data.p1Char || null;
        this.p2Char = data.p2Char || null;
        this.p1Texture = data.p1Texture || null;
        this.p2Texture = data.p2Texture || null;
        this.matchStarted = false;
        this.activePlayer = data.activePlayer || 1;

        // If returning from Costume Scene, save the pending choice
        this.pendingChar = data.pickedChar || null; 
        this.pendingTexture = data.pickedTexture || null; 
    }

    create() {
         // FORCE STOP FIGHT MUSIC WHEN ENTERING CHARACTER SELECT 
        this.sound.stopByKey('bgm_fight'); 

        if (this.cache.audio.exists('bgm_menu')) {
            let menuMusic = this.sound.get('bgm_menu');
            if (menuMusic && !menuMusic.isPlaying) menuMusic.play();
        }

        this.add.image(512, 288, 'background').setDisplaySize(1024, 576);
        this.add.rectangle(512, 288, 1024, 576, 0x000000, 0.6); 

        let dismissBtn = this.add.text(100, 50, '⬅ DISMISS', { fontSize: '20px', fill: '#fff', backgroundColor: '#e74c3c', padding: { x: 15, y: 10 } }).setOrigin(0.5).setInteractive();
        dismissBtn.on('pointerdown', () => {
            if (conn) { conn.close(); peer.destroy(); conn = null; peer = null; }
            this.scene.start('MainMenu');
        });

        // --- COIN DISPLAY ---
        this.currentCoins = 0;
        this.coinText = this.add.text(920, 50, '🪙 Loading...', { fontSize: '20px', fill: '#f1c40f', fontStyle: 'bold', backgroundColor: '#333', padding: { x: 15, y: 10 } }).setOrigin(0.5);
        if (currentUser) {
            db.collection('users').doc(currentUser).get().then(doc => {
                if (doc.exists) {
                    this.currentCoins = doc.data().coins || 0;
                    this.coinText.setText(`🪙 ${this.currentCoins} Coins`);
                } else {
                    this.coinText.setText(`🪙 0 Coins`);
                }
            }).catch(err => this.coinText.setText(`🪙 0 Coins`));
        }

        let modeText = this.gameMode === 'online' ? 'ONLINE PVP' : 'VS COMPUTER';
        this.add.text(512, 50, `SELECT FIGHTERS (${modeText})`, { fontSize: '40px', fill: '#fff', fontStyle: 'bold' }).setOrigin(0.5);
        
        this.p1Text = this.add.text(250, 100, 'P1: PICKING...', { fontSize: '24px', fill: '#3498db', fontStyle: 'bold' }).setOrigin(0.5);
        this.p2Text = this.add.text(774, 100, 'P2: WAITING...', { fontSize: '24px', fill: '#7f8c8d' }).setOrigin(0.5);

        const chars = ['aadhil', 'muthalib', 'adhya', 'shifana', 'abhinanda', 'aadhiljunise'];
        this.sprites = []; 
        let startX = 512 - ((chars.length - 1) * 140) / 2; 

       // TO TRACK EQUIPPED COSTUMES IN THE GRID 
        if (!this.gridTextures) {
            this.gridTextures = {
                aadhil: 'aadhil', muthalib: 'muthalib', adhya: 'adhya',
                shifana: 'shifana', abhinanda: 'abhinanda', aadhiljunise: 'aadhiljunise'
            };
        }
        // If we just came back from the costume menu, update the grid
        if (this.pendingChar && this.pendingTexture) {
            this.gridTextures[this.pendingChar] = this.pendingTexture;
        }
        //  -------------------------------------------------- 

        chars.forEach((char, index) => {
            let x = startX + (index * 140);
            let y = 300;
             //  FIX THE SIZE HERE 
            let sprite = this.add.image(x, y, this.gridTextures[char]);
            
            // Force all characters to be exactly 180 pixels tall in the menu
            let targetMenuHeight = 180; 
            sprite.setScale(targetMenuHeight / sprite.height);
            //  ----------------- 
            
            this.sprites.push({ name: char, sprite: sprite });
            
            sprite.setInteractive();
            sprite.on('pointerdown', () => { 
                this.scene.start('CostumeSelectScene', {
                    char: char, 
                    mode: this.gameMode, 
                    activePlayer: this.activePlayer, 
                    p1Char: this.p1Char, 
                    p2Char: this.p2Char,
                    p1Texture: this.p1Texture,
                    p2Texture: this.p2Texture
                }); 
            });
            
            let displayName = (char === 'aadhiljunise') ? 'AADHIL JUNISE' : char.toUpperCase();
            this.add.text(x, y + 120, displayName, { fontSize: '16px', fill: '#fff', fontStyle: 'bold' }).setOrigin(0.5);
        });

        this.startBtn = this.add.text(512, 520, 'CONTINUE', { fontSize: '32px', fill: '#2ecc71', fontStyle: 'bold', backgroundColor: '#000', padding: { x: 20, y: 10 } }).setOrigin(0.5).setVisible(false);

        this.startBtn.setInteractive();
        this.startBtn.on('pointerdown', () => {
            // Pass the textures to the next scene!
            this.scene.start('DifficultyScene', { p1: this.p1Char, p2: this.p2Char, p1Tex: this.p1Texture, p2Tex: this.p2Texture });
        });

        // Handle returning from Costume Scene
        if (this.pendingChar) {
            this.time.delayedCall(100, () => {
                this.handleSelection(this.pendingChar, this.pendingTexture);
                this.pendingChar = null; 
            });
        }

        if (this.gameMode === 'online' && conn) {
            conn.on('data', (data) => {
                if (data.type === 'pick') {
                    if (data.role === 'p1') { this.p1Char = data.char; this.p1Texture = data.texture; this.updateUI(); } 
                    else if (data.role === 'p2') { this.p2Char = data.char; this.p2Texture = data.texture; this.updateUI(); }
                    this.checkStartMatch();
                }
                if (data.type === 'start_match' && !isHost) {
                    this.scene.start('GameScene', { p1: data.p1, p2: data.p2, p1Tex: data.p1Tex, p2Tex: data.p2Tex, mode: 'online' });
                }
            });
        }
    }

    handleSelection(char, texture) {
        if (this.gameMode === 'online') {
            if (isHost) {
                this.p1Char = char; this.p1Texture = texture; this.updateUI();
                if (conn) conn.send({ type: 'pick', role: 'p1', char: char, texture: texture });
            } else {
                if (char === this.p1Char) return; 
                this.p2Char = char; this.p2Texture = texture; this.updateUI();
                if (conn) conn.send({ type: 'pick', role: 'p2', char: char, texture: texture });
            }
            this.checkStartMatch();
        } else {
            if (this.activePlayer === 2 && char === this.p1Char) return; 
            if (this.activePlayer === 1) { this.p1Char = char; this.p1Texture = texture; this.activePlayer = 2; } 
            else { this.p2Char = char; this.p2Texture = texture; this.activePlayer = 1; }
            this.updateUI();
            if (this.p1Char && this.p2Char) this.startBtn.setVisible(true);
        }
    }

        updateUI() {
        // Clear tint on all grid sprites
        this.sprites.forEach(s => s.sprite.clearTint());
        
        if (this.p1Char) {
            let p1Sprite = this.sprites.find(s => s.name === this.p1Char);
            if (p1Sprite) p1Sprite.sprite.setTint(0x3498db);
            
            let dName = (this.p1Char === 'aadhiljunise') ? 'AADHIL JUNISE' : this.p1Char.toUpperCase();
            // Check if they are using a costume (ends in _1)
            let isAltCostume = this.p1Texture && this.p1Texture.includes('_1');
            let costumeStr = isAltCostume ? ' (COSTUME)' : '';
            
            this.p1Text.setText(`P1: ${dName}${costumeStr}`);
            this.p1Text.setColor('#3498db');
        }
        
        if (this.p2Char) {
            let p2Sprite = this.sprites.find(s => s.name === this.p2Char);
            if (p2Sprite) p2Sprite.sprite.setTint(0xe74c3c);
            
            let dName = (this.p2Char === 'aadhiljunise') ? 'AADHIL JUNISE' : this.p2Char.toUpperCase();
            // Check if they are using a costume (ends in _1)
            let isAltCostume = this.p2Texture && this.p2Texture.includes('_1');
            let costumeStr = isAltCostume ? ' (COSTUME)' : '';
            
            this.p2Text.setText(`P2: ${dName}${costumeStr}`);
            this.p2Text.setColor('#e74c3c');
        }
    }

    checkStartMatch() {
        if (this.gameMode === 'online' && this.p1Char && this.p2Char && !this.matchStarted) {
            if (isHost) {
                this.matchStarted = true;
                if (conn) conn.send({ type: 'start_match', p1: this.p1Char, p2: this.p2Char, p1Tex: this.p1Texture, p2Tex: this.p2Texture });
                this.scene.start('GameScene', { p1: this.p1Char, p2: this.p2Char, p1Tex: this.p1Texture, p2Tex: this.p2Texture, mode: 'online' });
            }
        }
    }
}

// ==========================================
// NEW SCENE: COSTUME SELECTION
// ==========================================

class CostumeSelectScene extends Phaser.Scene {
    constructor() { super('CostumeSelectScene'); }

    init(data) {
        this.baseChar = data.char;
        this.mode = data.mode;
        this.activePlayer = data.activePlayer;
        this.p1Char = data.p1Char;
        this.p2Char = data.p2Char;
        this.p1Texture = data.p1Texture;
        this.p2Texture = data.p2Texture;
        
        this.selectedTexture = this.baseChar; 
        this.isUnlocked = false;
        this.currentCoins = 0;
    }

    create() {
        // 👇 THE MASTER CONFIGURATION DICTIONARY 👇
        const costumeData = {
            'aadhil':       { name: 'MOONLIGHT',          price: 1500, boost: '⚡ BOOST: SHOCKWAVE SMASH!' },
            'muthalib':     { name: 'INVISIBLE PRO MAX',  price: 1200, boost: '🛡️ BOOST: GHOST PROTOCOL!' },
            'adhya':        { name: 'SLEEPING BEAUTY',    price: 2000, boost: '🌸 BOOST: DREAMY RESTORATION!' },
            'shifana':      { name: 'CAPTURE QUEEN',      price: 1000, boost: '📸 BOOST: LIGHTNING FLASH!' },
            'abhinanda':    { name: 'ULTRA TALKER',       price: 1800, boost: '📢 BOOST: TOXIC OVERLOAD!' },
            'aadhiljunise': { name: '404 ERROR',          price: 2500, boost: '💻 BOOST: FATAL ERROR!' }
        };

        let charData = costumeData[this.baseChar];
        this.costumePrice = charData.price; // Store price for the buy function

        this.add.image(512, 288, 'background').setDisplaySize(1024, 576);
        this.add.rectangle(512, 288, 1024, 576, 0x000000, 0.8);

        let displayName = (this.baseChar === 'aadhiljunise') ? 'AADHIL JUNISE' : this.baseChar.toUpperCase();
        this.add.text(512, 80, `SELECT COSTUME FOR ${displayName}`, { fontSize: '40px', fill: '#f1c40f', fontStyle: 'bold' }).setOrigin(0.5);

        // Fetch user data from Firebase
        if (currentUser) {
            db.collection('users').doc(currentUser).get().then(doc => {
                if (doc.exists) {
                    this.currentCoins = doc.data().coins || 0;
                    this.isUnlocked = doc.data()[`unlocked_${this.baseChar}_1`] || false;
                    this.updateShopUI();
                }
            });
        }

        // Back Button
        let backBtn = this.add.text(100, 50, '⬅ BACK', { fontSize: '20px', fill: '#fff', backgroundColor: '#e74c3c', padding: { x: 15, y: 10 } }).setOrigin(0.5).setInteractive();
        backBtn.on('pointerdown', () => {
            this.scene.start('CharSelectScene', {
                pickedChar: this.p1Char, pickedTexture: this.p1Texture,
                mode: this.mode, activePlayer: this.activePlayer, p1Char: this.p1Char, p2Char: this.p2Char,
                p1Texture: this.p1Texture, p2Texture: this.p2Texture
            });
        });

        // Default Costume Box
        this.defaultBox = this.add.rectangle(300, 350, 300, 400, 0x222222, 0.5).setStrokeStyle(4, 0x3498db);
        this.add.text(300, 160, 'DEFAULT', { fontSize: '24px', fill: '#fff', fontStyle: 'bold' }).setOrigin(0.5);
        this.defaultSprite = this.add.image(300, 350, this.baseChar).setTint(0x3498db).setInteractive();
        let scaleDefault = Math.min(240 / this.defaultSprite.width, 280 / this.defaultSprite.height);
        this.defaultSprite.setScale(scaleDefault);
        
        // New Costume Box
        this.newBox = this.add.rectangle(724, 350, 300, 400, 0x222222, 0.5).setStrokeStyle(4, 0x555555);
        // 👇 DYNAMIC NAME HERE 👇
        this.add.text(724, 160, charData.name, { fontSize: '24px', fill: '#f1c40f', fontStyle: 'bold' }).setOrigin(0.5);
        
        // 👇 DYNAMIC BOOST TEXT HERE 👇
        this.add.text(724, 210, charData.boost, { 
            fontSize: '16px', fill: '#00ffff', fontStyle: 'bold', 
            backgroundColor: '#000', padding: {x: 10, y: 5}, align: 'center', wordWrap: { width: 260 }
        }).setOrigin(0.5).setDepth(10); 
        
        let newTextureKey = this.baseChar + '_1';
        this.newSprite = this.add.image(724, 350, newTextureKey).setInteractive();
        let scaleNew = Math.min(240 / this.newSprite.width, 280 / this.newSprite.height);
        this.newSprite.setScale(scaleNew);

        // Lock UI Elements
        this.lockIcon = this.add.text(724, 350, '🔒', { fontSize: '80px' }).setOrigin(0.5).setDepth(10);
        // 👇 DYNAMIC PRICE HERE 👇
        this.priceText = this.add.text(724, 430, `${this.costumePrice} 🪙`, { fontSize: '28px', fill: '#f1c40f', fontStyle: 'bold', backgroundColor: '#000', padding: {x:10, y:5} }).setOrigin(0.5).setDepth(10);

        // Clicking Logic
        this.defaultSprite.on('pointerdown', () => {
            this.selectedTexture = this.baseChar;
            this.defaultSprite.setTint(0x3498db); this.newSprite.clearTint();
            this.defaultBox.setStrokeStyle(4, 0x3498db); this.newBox.setStrokeStyle(4, 0x555555);
        });

        this.newSprite.on('pointerdown', () => {
            if (this.isUnlocked) {
                this.selectedTexture = newTextureKey;
                this.newSprite.setTint(0x3498db); this.defaultSprite.clearTint();
                this.newBox.setStrokeStyle(4, 0x3498db); this.defaultBox.setStrokeStyle(4, 0x3498db);
            } else {
                if (this.currentCoins >= this.costumePrice) {
                    let confirmBuy = window.confirm(`Unlock ${charData.name} for ${this.costumePrice} Coins?`);
                    if (confirmBuy) this.buyCostume();
                } else {
                    this.cameras.main.shake(200, 0.01);
                    let errorText = this.add.text(512, 250, 'NOT ENOUGH COINS!', { fontSize: '32px', fill: '#e74c3c', fontStyle: 'bold' }).setOrigin(0.5).setDepth(100);
                    this.time.delayedCall(1500, () => errorText.destroy());
                }
            }
        });

        // Confirm Button
        let confirmBtn = this.add.text(512, 520, 'CONFIRM', { fontSize: '32px', fill: '#fff', backgroundColor: '#2ecc71', padding: { x: 30, y: 15 } }).setOrigin(0.5).setInteractive();
        confirmBtn.on('pointerdown', () => {
            this.scene.start('CharSelectScene', {
                pickedChar: this.baseChar, pickedTexture: this.selectedTexture, mode: this.mode,
                activePlayer: this.activePlayer, p1Char: this.p1Char, p2Char: this.p2Char,
                p1Texture: this.p1Texture, p2Texture: this.p2Texture
            });
        });
    }

    updateShopUI() {
        if (this.isUnlocked) {
            this.lockIcon.setVisible(false);
            this.priceText.setVisible(false);
            this.newSprite.clearTint();
        } else {
            this.newSprite.setTint(0x555555); 
        }
    }

    buyCostume() {
        db.collection('users').doc(currentUser).update({
            coins: firebase.firestore.FieldValue.increment(-this.costumePrice), // 👈 DYNAMIC PRICE
            [`unlocked_${this.baseChar}_1`]: true
        }).then(() => {
            this.currentCoins -= this.costumePrice;
            this.isUnlocked = true;
            this.updateShopUI();
            
            let successText = this.add.text(512, 250, 'UNLOCKED!', { fontSize: '40px', fill: '#2ecc71', fontStyle: 'bold' }).setOrigin(0.5).setDepth(100);
            this.time.delayedCall(1500, () => successText.destroy());
            
            this.selectedTexture = this.baseChar + '_1';
            this.newSprite.setTint(0x3498db); this.defaultSprite.clearTint();
            this.newBox.setStrokeStyle(4, 0x3498db); this.defaultBox.setStrokeStyle(4, 0x555555);
        }).catch(err => {
            console.error("Purchase failed:", err);
            alert("Purchase failed. Check console.");
        });
    }
}

// ==========================================
// SCENE 4: DIFFICULTY SELECTION
// ==========================================
class DifficultyScene extends Phaser.Scene {
    constructor() { super('DifficultyScene'); }

    init(data) {
        this.p1Char = data.p1;
        this.p2Char = data.p2;
        this.p1Tex = data.p1Tex; // 👈 Add this
        this.p2Tex = data.p2Tex; // 👈 Add this
    }

    create() {
        this.add.image(512, 288, 'background').setDisplaySize(1024, 576);
        this.add.rectangle(512, 288, 1024, 576, 0x000000, 0.7);
        
                let backBtn = this.add.text(150, 450, '⬅ BACK', { fontSize: '24px', fill: '#fff', backgroundColor: '#e74c3c', padding: { x: 20, y: 10 } }).setOrigin(0.5).setInteractive();
        backBtn.on('pointerdown', () => { 
            this.scene.start('CharSelectScene', { 
                p1Char: this.p1Char, 
                p2Char: this.p2Char, 
                p1Texture: this.p1Tex, // <-- Keep costume
                p2Texture: this.p2Tex, // <-- Keep costume
                mode: 'ai' 
            }); 
        });

        this.add.text(512, 150, 'SELECT DIFFICULTY', { fontSize: '50px', fill: '#fff', fontStyle: 'bold' }).setOrigin(0.5);

        let easyBtn = this.add.text(300, 300, 'EASY', { fontSize: '32px', fill: '#fff', backgroundColor: '#2ecc71', padding: { x: 30, y: 15 } }).setOrigin(0.5).setInteractive();
        easyBtn.on('pointerdown', () => { this.startGame('Easy'); });

        let normalBtn = this.add.text(512, 300, 'NORMAL', { fontSize: '32px', fill: '#fff', backgroundColor: '#f39c12', padding: { x: 30, y: 15 } }).setOrigin(0.5).setInteractive();
        normalBtn.on('pointerdown', () => { this.startGame('Normal'); });

        let hardBtn = this.add.text(724, 300, 'HARD', { fontSize: '32px', fill: '#fff', backgroundColor: '#e74c3c', padding: { x: 30, y: 15 } }).setOrigin(0.5).setInteractive();
        hardBtn.on('pointerdown', () => { this.startGame('Hard'); });
    }

    startGame(difficulty) {
        //  Pass the textures to GameScene 
        this.scene.start('GameScene', { p1: this.p1Char, p2: this.p2Char, p1Tex: this.p1Tex, p2Tex: this.p2Tex, diff: difficulty, mode: 'ai' });
    }
}
// ==========================================
// SCENE 5: LEADERBOARD (FIREBASE VERSION)
// ==========================================
class LeaderboardScene extends Phaser.Scene {
    constructor() { super('LeaderboardScene'); }

    create() {
        this.add.image(512, 288, 'background').setDisplaySize(1024, 576);
        this.add.rectangle(512, 288, 1024, 576, 0x000000, 0.85);

        this.add.text(512, 60, '🏆 HALL OF FAME 🏆', { fontSize: '50px', fill: '#f1c40f', fontStyle: 'bold' }).setOrigin(0.5);

        let backBtn = this.add.text(100, 50, '⬅ BACK', { fontSize: '20px', fill: '#fff', backgroundColor: '#e74c3c', padding: { x: 15, y: 10 } }).setOrigin(0.5).setInteractive();
        backBtn.on('pointerdown', () => { this.scene.start('MainMenu'); });

        this.onlineTab = this.add.text(300, 130, '🌐 ONLINE PVP', { fontSize: '20px', fill: '#fff', backgroundColor: '#3498db', padding: { x: 15, y: 10 } }).setOrigin(0.5).setInteractive();
        this.aiTab = this.add.text(512, 130, '🤖 VS COMPUTER', { fontSize: '20px', fill: '#fff', backgroundColor: '#7f8c8d', padding: { x: 15, y: 10 } }).setOrigin(0.5).setInteractive();
        this.userTab = this.add.text(724, 130, '👤 TOP PLAYERS', { fontSize: '20px', fill: '#fff', backgroundColor: '#f39c12', padding: { x: 15, y: 10 } }).setOrigin(0.5).setInteractive();


        this.tableContainer = this.add.container(0, 0);
        this.loadingText = this.add.text(512, 288, 'Fetching Champions...', { fontSize: '24px', fill: '#fff' }).setOrigin(0.5);

        this.drawTable('online');
        
        this.onlineTab.on('pointerdown', () => { this.updateTabStyles('online'); this.drawTable('online'); });
        this.aiTab.on('pointerdown', () => { this.updateTabStyles('ai'); this.drawTable('ai'); });
        this.userTab.on('pointerdown', () => { this.updateTabStyles('users'); this.drawTable('users'); });
    }

        updateTabStyles(mode) {
        this.onlineTab.setStyle({ backgroundColor: '#7f8c8d' });
        this.aiTab.setStyle({ backgroundColor: '#7f8c8d' });
        this.userTab.setStyle({ backgroundColor: '#7f8c8d' });

        if (mode === 'online') this.onlineTab.setStyle({ backgroundColor: '#3498db' });
        else if (mode === 'ai') this.aiTab.setStyle({ backgroundColor: '#e67e22' });
        else if (mode === 'users') this.userTab.setStyle({ backgroundColor: '#f39c12' });
    }

        drawTable(mode) {
        this.tableContainer.removeAll(true);
        
        let collectionName = '';
        if (mode === 'online') collectionName = 'leaderboard_online';
        else if (mode === 'ai') collectionName = 'leaderboard_ai';
        else if (mode === 'users') collectionName = 'users'; // Read from the users collection!

        if (this.loadingText.active) this.loadingText.setText('Fetching Champions...');

        // For 'users', sort by wins. For characters, sort by wins.
        db.collection(collectionName).orderBy("wins", "desc").limit(10).get()
            .then((querySnapshot) => {
                if (this.loadingText.active) this.loadingText.destroy();
                this.tableContainer.removeAll(true);

                let players = [];
                querySnapshot.forEach((doc) => {
                    let data = doc.data();
                    // For character leaderboard, doc.id is the char name. For users, doc.id is the username.
                    players.push({ name: doc.id, wins: data.wins || 0 });
                });

                // Filter out users with 0 wins (optional)
                if (mode === 'users') {
                    players = players.filter(p => p.wins > 0);
                }

                if (players.length === 0) {
                    let emptyText = this.add.text(512, 300, `No ${mode === 'users' ? 'Player' : mode.toUpperCase()} fights recorded yet!`, { fontSize: '24px', fill: '#bdc3c7' }).setOrigin(0.5);
                    this.tableContainer.add(emptyText);
                    return;
                }

                let tableColor = mode === 'online' ? 0x3498db : (mode === 'ai' ? 0xe67e22 : 0xf39c12);
                let tableBg = this.add.rectangle(512, 360, 800, 380, 0x222222, 0.8).setStrokeStyle(4, tableColor);
                let headerRank = this.add.text(200, 190, 'RANK', { fontSize: '22px', fill: '#f1c40f', fontStyle: 'bold' });
                let headerName = this.add.text(400, 190, mode === 'users' ? 'PLAYER NAME' : 'FIGHTER', { fontSize: '22px', fill: '#f1c40f', fontStyle: 'bold' });
                let headerWins = this.add.text(750, 190, 'WINS', { fontSize: '22px', fill: '#f1c40f', fontStyle: 'bold' }).setOrigin(1, 0);
                this.tableContainer.add([tableBg, headerRank, headerName, headerWins]);

                players.forEach((player, index) => {
                    let yPos = 250 + (index * 45);
                    let color = '#fff';
                    let rankIcon = `#${index + 1}`;
                    if (index === 0) { color = '#f1c40f'; rankIcon = '🥇'; }
                    else if (index === 1) { color = '#bdc3c7'; rankIcon = '🥈'; }
                    else if (index === 2) { color = '#cd7f32'; rankIcon = '🥉'; }

                    let displayName = player.name.toUpperCase();
                    
                    if (index % 2 === 0) {
                        let rowBg = this.add.rectangle(512, yPos, 760, 40, 0xffffff, 0.05).setOrigin(0.5);
                        this.tableContainer.add(rowBg);
                    }

                    let rankText = this.add.text(220, yPos, rankIcon, { fontSize: '24px', fill: color, fontStyle: 'bold' }).setOrigin(0.5);
                    let nameText = this.add.text(320, yPos, displayName, { fontSize: '24px', fill: color }).setOrigin(0, 0.5);
                    let winsText = this.add.text(750, yPos, `${player.wins} WINS`, { fontSize: '24px', fill: color, fontStyle: 'bold' }).setOrigin(1, 0.5);
                    
                    this.tableContainer.add([rankText, nameText, winsText]);
                });
            })
            .catch((error) => {
                console.error("Error fetching leaderboard: ", error);
                if (this.loadingText.active) this.loadingText.setText("⚠️ Failed to load leaderboard.");
            });
    }
}

// ==========================================
// SCENE 6: GAME
// ==========================================
class GameScene extends Phaser.Scene {
    constructor() { super('GameScene'); }

        init(data) {
        this.p1Name = data.p1 || 'aadhil'; 
        this.p2Name = data.p2 || 'muthalib';
        
       
        this.p1Tex = data.p1Tex || this.p1Name; 
        this.p2Tex = data.p2Tex || this.p2Name;

        this.difficulty = data.diff || 'Normal';
        this.gameMode = data.mode || 'ai'; 
        this.isPaused = false; 
    }

    create() {

        this.p1Stunned = false;
        this.p2Stunned = false;

        let menuMusic = this.sound.get('bgm_menu');
        if (menuMusic && menuMusic.isPlaying) menuMusic.stop();

        if (this.cache.audio.exists('bgm_fight')) {
            this.sound.stopByKey('bgm_fight');
            this.fightMusic = this.sound.add('bgm_fight', { loop: true, volume: 0.4 });
            this.fightMusic.play();
        }

        this.playerHealth = 100; this.enemyHealth = 100; this.isGameOver = false;
        this.p1SpecialReady = true; this.p2SpecialReady = true; this.playerAttackCooldown = false;
        this.btnLeftPressed = false; this.btnRightPressed = false; this.btnJumpPressed = false;

        this.add.image(512, 288, 'background').setDisplaySize(1024, 576);
        this.add.rectangle(512, 288, 1024, 576, 0x000000, 0.4);

        this.physics.world.setBounds(0, 0, 1024, 576);
        const ground = this.add.rectangle(512, 550, 1024, 50, 0x7f8c8d);
        this.physics.add.existing(ground, true); 

        // 1. Create the sprites and set their Y position to the top of the ground (525)
        this.player = this.physics.add.sprite(250, 525, this.p1Tex).setCollideWorldBounds(true);
        this.enemy = this.physics.add.sprite(774, 525, this.p2Tex).setFlipX(true).setCollideWorldBounds(true);

        // 2. Anchor them at their FEET (Bottom Center). 
        // This fixes the sinking issue and makes jumping work perfectly!
        this.player.setOrigin(0.5, 1);
        this.enemy.setOrigin(0.5, 1);

        // 3. Scale them to the exact same height (220 pixels)
        const targetHeight = 220;
        this.player.setScale(targetHeight / this.player.height);
        this.enemy.setScale(targetHeight / this.enemy.height);

        // 4. Let Phaser handle the hitbox naturally based on the origin. 
        // We only shrink it slightly so their arms don't hit each other from across the screen.
        this.player.body.setSize(this.player.width * 0.6, this.player.height * 0.95);
        this.enemy.body.setSize(this.enemy.width * 0.6, this.enemy.height * 0.95);

        this.physics.add.collider(this.player, ground); this.physics.add.collider(this.enemy, ground);

        let p1Display = (this.p1Name === 'aadhiljunise') ? 'AADHIL JUNISE' : this.p1Name.toUpperCase();
        let p2Display = (this.p2Name === 'aadhiljunise') ? 'AADHIL JUNISE' : this.p2Name.toUpperCase();

        this.add.text(50, 30, p1Display, { fontSize: '24px', fill: '#fff', fontStyle: 'bold' });
        this.playerHealthBar = this.add.rectangle(50, 60, 300, 20, 0x2ecc71).setOrigin(0, 0.5);
        this.p1SpecialText = this.add.text(50, 80, 'Special (F): READY', { fontSize: '16px', fill: '#f1c40f' });

        this.add.text(750, 30, p2Display, { fontSize: '24px', fill: '#fff', fontStyle: 'bold' });
        this.enemyHealthBar = this.add.rectangle(974, 60, 300, 20, 0x2ecc71).setOrigin(1, 0.5);
        
        this.add.text(512, 30, `MODE: ${this.gameMode === 'online' ? 'ONLINE PVP' : this.difficulty.toUpperCase()}`, { fontSize: '20px', fill: '#f1c40f', fontStyle: 'bold' }).setOrigin(0.5);

        // PAUSE UI
        this.pauseBtn = this.add.text(512, 75, '⏸️ PAUSE', { fontSize: '18px', fill: '#fff', backgroundColor: '#e67e22', padding: { x: 15, y: 5 } })
            .setOrigin(0.5).setInteractive().setDepth(500);
        this.pauseBtn.on('pointerdown', () => this.togglePause());
        
        this.pauseMenu = this.add.container(0, 0).setVisible(false).setDepth(1000);
        let pauseBg = this.add.rectangle(512, 288, 1024, 576, 0x000000, 0.85);
        let pauseTitle = this.add.text(512, 150, 'PAUSED', { fontSize: '64px', fill: '#f1c40f', fontStyle: 'bold' }).setOrigin(0.5);
        
        let resumeBtn = this.add.text(512, 300, 'RESUME', { fontSize: '32px', fill: '#fff', backgroundColor: '#2ecc71', padding: { x: 30, y: 15 } }).setOrigin(0.5).setInteractive();
        resumeBtn.on('pointerdown', () => this.togglePause());

        this.pauseMuteBtn = this.add.text(512, 400, this.sound.mute ? '🔇 SOUND OFF' : '🔊 SOUND ON', { fontSize: '32px', fill: '#fff', backgroundColor: '#34495e', padding: { x: 30, y: 15 } }).setOrigin(0.5).setInteractive();
        this.pauseMuteBtn.on('pointerdown', () => {
            this.sound.mute = !this.sound.mute;
            this.pauseMuteBtn.setText(this.sound.mute ? '🔇 SOUND OFF' : '🔊 SOUND ON');
        });

        let leaveBtn = this.add.text(512, 500, 'LEAVE GAME', { fontSize: '32px', fill: '#fff', backgroundColor: '#e74c3c', padding: { x: 30, y: 15 } }).setOrigin(0.5).setInteractive();
        leaveBtn.on('pointerdown', () => this.leaveGame());

        this.pauseMenu.add([pauseBg, pauseTitle, resumeBtn, this.pauseMuteBtn, leaveBtn]);

        // CONTROLS
        this.cursors = this.input.keyboard.createCursorKeys();
        this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
        this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
        this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
        this.punchKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.J);
        this.kickKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.K);
        this.specialKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.F);
        this.blockKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
        this.btnBlockPressed = false;

        this.createTouchButton(100, 480, '◀', 0x95a5a6, () => { this.btnLeftPressed = true; }, () => { this.btnLeftPressed = false; });
        this.createTouchButton(220, 480, '▶', 0x95a5a6, () => { this.btnRightPressed = true; }, () => { this.btnRightPressed = false; });
        this.createTouchButton(160, 380, '▲', 0x95a5a6, () => { this.btnJumpPressed = true; }, () => { this.btnJumpPressed = false; });
        this.createTouchButton(850, 480, 'PUNCH', 0xe74c3c, () => this.doLocalAttack('punch'), () => {});
        this.createTouchButton(700, 480, 'KICK', 0x3498db, () => this.doLocalAttack('kick'), () => {});
        this.createTouchButton(550, 480, 'SPECIAL', 0xf1c40f, () => this.doLocalSpecial(), () => {});
        this.createTouchButton(850, 380, 'BLOCK', 0x9b59b6, () => { this.btnBlockPressed = true; }, () => { this.btnBlockPressed = false; });

        // NETWORK SYNC
        if (this.gameMode === 'online' && conn) {
            this.syncTimer = this.time.addEvent({
                delay: 30, 
                callback: () => {
                    if (this.isPaused || this.isGameOver) return;
                    conn.send({
                        type: 'move',
                        x: isHost ? this.player.x : this.enemy.x,
                        y: isHost ? this.player.y : this.enemy.y,
                        flipX: isHost ? this.player.flipX : this.enemy.flipX
                    });
                },
                loop: true
            });

            conn.on('data', (data) => {
                if (this.isPaused || this.isGameOver) return; 
                if (data.type === 'move') {
                    if (isHost) { this.enemy.x = data.x; this.enemy.y = data.y; this.enemy.setFlipX(data.flipX); } 
                    else { this.player.x = data.x; this.player.y = data.y; this.player.setFlipX(data.flipX); }
                } else if (data.type === 'health') {
                    this.playerHealth = data.p1Health;
                    this.enemyHealth = data.p2Health;
                    if (data.attacker === 'p1') { this.enemy.setTint(0xff0000); setTimeout(() => this.enemy.clearTint(), 150); } 
                    else { this.player.setTint(0xff0000); setTimeout(() => this.player.clearTint(), 150); }
                }
            });

            conn.on('close', () => {
                if (!this.isGameOver) {
                    this.isGameOver = true;
                    if (this.fightMusic) this.fightMusic.stop();
                    this.add.rectangle(512, 288, 1024, 576, 0x000000, 0.9).setDepth(1001);
                    this.add.text(512, 288, 'OPPONENT LEFT THE GAME', { fontSize: '50px', fill: '#e74c3c', fontStyle: 'bold' }).setOrigin(0.5).setDepth(1002);
                    this.time.delayedCall(3000, () => { this.scene.start('MainMenu'); });
                }
            });
        }
    }

    togglePause() {
        this.isPaused = !this.isPaused;
        if (this.isPaused) {
            this.physics.pause();
            if (this.syncTimer) this.syncTimer.paused = true; 
            this.pauseMenu.setVisible(true);
            this.pauseBtn.setVisible(false);
        } else {
            this.physics.resume();
            if (this.syncTimer) this.syncTimer.paused = false;
            this.pauseMenu.setVisible(false);
            this.pauseBtn.setVisible(true);
        }
    }

    leaveGame() {
        this.isGameOver = true;
        
        // 👇 BULLETPROOF WAY TO STOP AUDIO 👇
        this.sound.stopByKey('bgm_fight'); 
        if (this.fightMusic) this.fightMusic.stop(); // Stop the specific instance
        
        this.sound.stopByKey('sfx_win'); 
        this.sound.stopByKey('sfx_lose');

        if (this.gameMode === 'online' && conn) { 
            conn.close(); peer.destroy(); conn = null; peer = null; 
        }

        if (this.cache.audio.exists('bgm_menu')) {
            let menuMusic = this.sound.get('bgm_menu');
            if (!menuMusic) menuMusic = this.sound.add('bgm_menu', { loop: true, volume: 0.5 });
            if (!menuMusic.isPlaying) menuMusic.play();
        }
        this.scene.start('MainMenu');
    }

    createTouchButton(x, y, label, color, callbackDown, callbackUp) {
        let btn = this.add.text(x, y, label, { fontSize: '24px', fill: '#fff', fontStyle: 'bold', backgroundColor: Phaser.Display.Color.IntegerToColor(color).rgba, padding: { x: 20, y: 15 } }).setOrigin(0.5).setInteractive().setAlpha(0.6);
        btn.on('pointerdown', () => { btn.setAlpha(1); callbackDown(); });
        btn.on('pointerup', () => { btn.setAlpha(0.6); callbackUp(); });
        btn.on('pointerout', () => { btn.setAlpha(0.6); callbackUp(); });
    }

    update() {
        if (this.isGameOver || this.isPaused) return;

        if (this.gameMode === 'ai' || (this.gameMode === 'online' && isHost)) {
                        // Check if blocking
            this.isBlocking = (this.blockKey.isDown || this.cursors.down.isDown || this.btnBlockPressed);
            if (this.p1Stunned) {
                this.player.setVelocityX(0);
            } else {
            if (this.isBlocking) {
                this.player.setVelocityX(0); // Can't move while blocking
                this.player.setTint(0x9b59b6); // Purple tint to show block
            } else {
                this.player.clearTint();
                if (this.cursors.left.isDown || this.keyA.isDown || this.btnLeftPressed) { this.player.setVelocityX(-250); } 
                else if (this.cursors.right.isDown || this.keyD.isDown || this.btnRightPressed) { this.player.setVelocityX(250); } 
                else { this.player.setVelocityX(0); }
            }

            if ((this.cursors.up.isDown || this.keyW.isDown || this.btnJumpPressed) && this.player.body.touching.down) {
                this.player.setVelocityY(-600); this.btnJumpPressed = false;
            }

            if (Phaser.Input.Keyboard.JustDown(this.punchKey)) this.doLocalAttack('punch');
            if (Phaser.Input.Keyboard.JustDown(this.kickKey)) this.doLocalAttack('kick');
            if (Phaser.Input.Keyboard.JustDown(this.specialKey)) this.doLocalSpecial();
        } 
    }
        else if (this.gameMode === 'online' && !isHost) {
                        // Check if blocking
            this.isBlocking = (this.blockKey.isDown || this.cursors.down.isDown || this.btnBlockPressed);

             if (this.p2Stunned) { // Note: P2 uses p2Stunned
                this.player.setVelocityX(0);
            } else {
            if (this.isBlocking) {
                this.player.setVelocityX(0); // Can't move while blocking
                this.player.setTint(0x9b59b6); // Purple tint to show block
            } else {
                this.player.clearTint();
                if (this.cursors.left.isDown || this.keyA.isDown || this.btnLeftPressed) { this.player.setVelocityX(-250); } 
                else if (this.cursors.right.isDown || this.keyD.isDown || this.btnRightPressed) { this.player.setVelocityX(250); } 
                else { this.player.setVelocityX(0); }
            }

            if ((this.cursors.up.isDown || this.keyW.isDown || this.btnJumpPressed) && this.enemy.body.touching.down) {
                this.enemy.setVelocityY(-600); this.btnJumpPressed = false;
            }

            if (Phaser.Input.Keyboard.JustDown(this.punchKey)) this.doLocalAttack('punch');
            if (Phaser.Input.Keyboard.JustDown(this.kickKey)) this.doLocalAttack('kick');
            if (Phaser.Input.Keyboard.JustDown(this.specialKey)) this.doLocalSpecial();
        }
    }
        if (this.gameMode === 'ai') {
            if (this.p2Stunned) {
                this.enemy.setVelocityX(0);
            } else {
            let enemySpeed = 150; let attackChance = 0.02; let specialChance = 0.01;
            if (this.difficulty === 'Easy') { enemySpeed = 80; attackChance = 0.008; specialChance = 0.003; } 
            else if (this.difficulty === 'Hard') { enemySpeed = 250; attackChance = 0.05; specialChance = 0.03; }
            
            if (Math.random() < 0.1) { this.enemy.setTint(0x9b59b6); } // AI randomly blocks

            if (Math.abs(this.enemy.x - this.player.x) > 100) {
                if (this.enemy.x > this.player.x) { this.enemy.setVelocityX(-enemySpeed); this.enemy.setFlipX(true); }
                else { this.enemy.setVelocityX(enemySpeed); this.enemy.setFlipX(false); }
            } else {
                this.enemy.setVelocityX(0);
                if (Math.random() < attackChance) this.executeAttack(this.enemy, this.player, 'punch');
                if (Math.random() < specialChance && this.p2SpecialReady) this.useSpecial(this.p2Name, false);
            }
        }

        this.playerHealthBar.width = (Math.max(0, this.playerHealth) / 100) * 300;
        this.enemyHealthBar.width = (Math.max(0, this.enemyHealth) / 100) * 300;

        if (this.enemyHealth <= 0 && !this.isGameOver) this.endGame('PLAYER');
        if (this.playerHealth <= 0 && !this.isGameOver) this.endGame('ENEMY');
    }
}

    doLocalAttack(type) {
        if (this.isBlocking) return; // Can't attack while blocking
        if (this.playerAttackCooldown || this.isPaused) return;
        this.playerAttackCooldown = true;
        setTimeout(() => this.playerAttackCooldown = false, type === 'kick' ? 600 : 300);

        let sfxKey = type === 'kick' ? 'sfx_kick' : 'sfx_punch';
        if (!this.sound.mute && this.cache.audio.exists(sfxKey)) this.sound.play(sfxKey, { volume: 0.6 });

        let attacker = isHost || this.gameMode === 'ai' ? this.player : this.enemy;
        let defender = isHost || this.gameMode === 'ai' ? this.enemy : this.player;
        this.executeAttack(attacker, defender, type);
    }

        executeAttack(attacker, defender, type) {
        let distance = Phaser.Math.Distance.Between(attacker.x, attacker.y, defender.x, defender.y);
        if (distance < (type === 'kick' ? 220 : 180)) {
            
            // Determine if the defender is blocking
            let isDefenderBlocking = false;
            if (defender === this.player) {
                isDefenderBlocking = this.isBlocking;
            } else {
                // If it's online, you could sync block states, but for now we assume AI doesn't block
                // (Or if you want AI to block, you can add a random chance here)
                isDefenderBlocking = false; 
            }

            // Calculate damage
            let damage = (type === 'kick' ? 15 : 10);

            if (isDefenderBlocking) {
                damage = Math.floor(damage * 0.2); // 80% damage reduction
                this.createHitSpark(defender.x, defender.y, true);
                vibrateDevice(20);
                // Don't move the attacker back if blocked
            } else {
                this.createHitSpark(defender.x, defender.y, false);
                // Pushback effect
                attacker.x += (attacker.x < defender.x ? 30 : -30);
                if (type === 'kick') { defender.setTint(0xffaa00); this.cameras.main.shake(100, 0.005); vibrateDevice(80); }
                else { defender.setTint(0xff0000); vibrateDevice(40); }
                setTimeout(() => { if(!this.isBlocking) defender.clearTint(); }, 150);
            }
            
            // Apply damage
            if (defender === this.enemy) this.enemyHealth -= damage;
            if (defender === this.player) this.playerHealth -= damage;
            
            if (this.gameMode === 'online' && conn) {
                conn.send({ type: 'health', p1Health: this.playerHealth, p2Health: this.enemyHealth, attacker: isHost ? 'p1' : 'p2' });
            }
        }
    }

    // --- NEW FUNCTION FOR HIT SPARKS ---
    createHitSpark(x, y, isBlocked) {
        let color = isBlocked ? 0x9b59b6 : 0xffaa00; // Purple for block, Orange for hit
        let spark = this.add.circle(x, y, 15, color, 1);
        
        this.tweens.add({
            targets: spark,
            scale: isBlocked ? 1.5 : 3.5,
            alpha: 0,
            duration: 250,
            ease: 'Quad.easeOut',
            onComplete: () => spark.destroy()
        });
    }

    doLocalSpecial() {
        if (this.isBlocking) return; // Can't attack while blocking
        if (this.isPaused) return;
        let attacker = isHost || this.gameMode === 'ai' ? this.player : this.enemy;
        let characterName = isHost || this.gameMode === 'ai' ? this.p1Name : this.p2Name;
        let isP1 = isHost || this.gameMode === 'ai';
        
        if (isP1 && this.p1SpecialReady) {
            this.useSpecial(characterName, true);
            if (this.gameMode === 'online' && conn) conn.send({ type: 'health', p1Health: this.playerHealth, p2Health: this.enemyHealth, attacker: 'p1' });
        } else if (!isP1 && this.p2SpecialReady) {
            this.useSpecial(characterName, false);
            if (this.gameMode === 'online' && conn) conn.send({ type: 'health', p1Health: this.playerHealth, p2Health: this.enemyHealth, attacker: 'p2' });
        }
    }

            useSpecial(character, isPlayer) {
        let maxVariations = 3; 
        let randomIndex = Phaser.Math.Between(1, maxVariations);
        let powerSfxKey = `${character}_power_${randomIndex}`;
        if (!this.cache.audio.exists(powerSfxKey)) powerSfxKey = `${character}_power`;
        if (!this.sound.mute && this.cache.audio.exists(powerSfxKey)) this.sound.play(powerSfxKey, { volume: 0.8 });

        let targetHealth = isPlayer ? 'enemyHealth' : 'playerHealth';
        let targetSprite = isPlayer ? this.enemy : this.player;
        let attackerSprite = isPlayer ? this.player : this.enemy;
        
        if (isPlayer) {
            this.p1SpecialReady = false; this.p1SpecialText.setText('Special: COOLDOWN...');
            this.time.delayedCall(5000, () => { this.p1SpecialReady = true; this.p1SpecialText.setText('Special (F): READY'); });
        } else { 
            this.p2SpecialReady = false; 
            this.time.delayedCall(5000, () => { this.p2SpecialReady = true; }); 
        }

        // 👇 CHECK IF PREMIUM COSTUME IS EQUIPPED 👇
        let isPremium = (isPlayer && this.p1Tex === `${character}_1`) || (!isPlayer && this.p2Tex === `${character}_1`);

        // Helper to apply stun
        let applyStun = (isTargetP1) => {
            if (isTargetP1) {
                this.p1Stunned = true;
                this.time.delayedCall(1500, () => this.p1Stunned = false);
            } else {
                this.p2Stunned = true;
                this.time.delayedCall(1500, () => this.p2Stunned = false);
            }
        };
        let isTargetP1 = (targetSprite === this.player);

        switch (character) {
            case 'aadhil': 
                if (isPremium) {
                    this.showFloatingText("SHOCKWAVE SMASH!", attackerSprite); 
                    this[targetHealth] -= 35; 
                    this.animateShockwave(attackerSprite, targetSprite); 
                } else {
                    this.showFloatingText("ESP32 ZAP!", attackerSprite); 
                    this[targetHealth] -= 25; 
                    this.animateLightning(attackerSprite, targetSprite); 
                }
                break;

            case 'muthalib': 
                if (isPremium) {
                    this.showFloatingText("GHOST PROTOCOL!", attackerSprite); 
                    if (isPlayer) this.playerHealth = Math.min(100, this.playerHealth + 40); 
                    else this.enemyHealth = Math.min(100, this.enemyHealth + 40); 
                    this.animateGhostShield(attackerSprite); 
                } else {
                    this.showFloatingText("INVINCIBLE!", attackerSprite); 
                    if (isPlayer) this.playerHealth += 15; 
                    this.animateGoldShield(attackerSprite); 
                }
                break;

            case 'adhya': 
                if (isPremium) {
                    this.showFloatingText("DREAMY RESTORATION!", attackerSprite); 
                    if (isPlayer) this.playerHealth = Math.min(100, this.playerHealth + 40); 
                    else this.enemyHealth = Math.min(100, this.enemyHealth + 40); 
                    this.animateDreamyHeal(attackerSprite); 
                    applyStun(isTargetP1); // Stuns the opponent!
                } else {
                    this.showFloatingText("Zzz... Healed!", attackerSprite); 
                    if (isPlayer) this.playerHealth = Math.min(100, this.playerHealth + 30); 
                    else this.enemyHealth = Math.min(100, this.enemyHealth + 30); 
                    this.animateHeal(attackerSprite); 
                }
                break;

            case 'shifana': 
                if (isPremium) {
                    this.showFloatingText("LIGHTNING FLASH!", attackerSprite); 
                    this[targetHealth] -= 20; // Now does damage!
                    this.animateCameraLightning(targetSprite); 
                } else {
                    this.showFloatingText("FLASH BANG!", attackerSprite); 
                    this.animateFlash(targetSprite); 
                }
                break;

            case 'abhinanda': 
                if (isPremium) {
                    this.showFloatingText("TOXIC OVERLOAD!", attackerSprite); 
                    this[targetHealth] -= 25; 
                    this.animateToxicOverload(attackerSprite, targetSprite); 
                    applyStun(isTargetP1); // Stuns the opponent!
                } else {
                    this.showFloatingText("TRASH TALK!", attackerSprite); 
                    this[targetHealth] -= 15; 
                    this.animateSoundWaves(attackerSprite); 
                }
                break;

            case 'aadhiljunise': 
                if (isPremium) {
                    this.showFloatingText("FATAL ERROR!", attackerSprite); 
                    this[targetHealth] -= 45; // Huge Damage
                    this.animateFatalError(targetSprite); 
                } else {
                    this.showFloatingText("SYSTEM OVERRIDE!", attackerSprite); 
                    this[targetHealth] -= 30; 
                    if (isPlayer) this.playerHealth = Math.min(100, this.playerHealth + 20); 
                    else this.enemyHealth = Math.min(100, this.enemyHealth + 20); 
                    this.animateCodeRain(targetSprite); 
                }
                break;
        }
    }
        animateGhostShield(attacker) {
        attacker.setTint(0xff0000); // Red tint
        attacker.setAlpha(0.5); // Turns semi-transparent (ghost!)
        let shield = this.add.circle(attacker.x, attacker.y, 60).setStrokeStyle(8, 0xff0000, 1);
        this.tweens.add({ 
            targets: shield, scale: 1.5, alpha: 0, yoyo: true, repeat: 2, duration: 300, 
            onComplete: () => { shield.destroy(); attacker.clearTint(); attacker.setAlpha(1); } 
        });
    }

    animateDreamyHeal(target) {
        target.setTint(0xffb6c1); // Pink tint
        for(let i=0; i<8; i++) {
            let star = this.add.text(target.x + Phaser.Math.Between(-50, 50), target.y, "✨", { fontSize: '30px' }).setOrigin(0.5);
            this.tweens.add({ targets: star, y: target.y - Phaser.Math.Between(50, 150), alpha: 0, duration: 800, delay: i * 100, onComplete: () => star.destroy() });
        }
        let healCircle = this.add.circle(target.x, target.y, 50, 0xffb6c1, 0.5);
        this.tweens.add({ targets: healCircle, scale: 3, alpha: 0, duration: 600, onComplete: () => healCircle.destroy() });
        setTimeout(() => target.clearTint(), 800);
    }

    animateCameraLightning(target) {
        this.cameras.main.flash(300, 255, 255, 255); // Blinding flash
        this.cameras.main.shake(200, 0.01);
        let lightning = this.add.graphics();
        lightning.lineStyle(10, 0x00ffff, 1);
        lightning.beginPath();
        lightning.moveTo(target.x, 0);
        lightning.lineTo(target.x - 40, target.y - 100);
        lightning.lineTo(target.x + 40, target.y - 50);
        lightning.lineTo(target.x, target.y);
        lightning.strokePath();
        this.tweens.add({ targets: lightning, alpha: 0, duration: 400, onComplete: () => lightning.destroy() });
    }

    animateToxicOverload(attacker, target) {
        for(let i=0; i<4; i++) {
            let wave = this.add.circle(attacker.x, attacker.y, 20).setStrokeStyle(6, 0xff00ff, 1);
            this.tweens.add({ targets: wave, scale: 8, alpha: 0, duration: 600, delay: i * 100, ease: 'Sine.easeOut', onComplete: () => wave.destroy() });
        }
        target.setTint(0xff00ff);
        let symbols = ['?!', '💢', '💬'];
        for(let i=0; i<3; i++) {
            let txt = this.add.text(target.x + Phaser.Math.Between(-40, 40), target.y - 50, symbols[Phaser.Math.Between(0, 2)], { fontSize: '40px' }).setOrigin(0.5);
            this.tweens.add({ targets: txt, y: target.y - 150, alpha: 0, duration: 800, onComplete: () => txt.destroy() });
        }
        setTimeout(() => target.clearTint(), 1000);
    }

    animateFatalError(target) {
        this.cameras.main.shake(300, 0.02);
        target.setTint(0x00ff00);
        for(let i=0; i<10; i++) {
            let glitch = this.add.text(target.x + Phaser.Math.Between(-80, 80), target.y + Phaser.Math.Between(-80, 80), "ERROR", { fontSize: '20px', fill: '#00ff00', fontFamily: 'monospace' }).setOrigin(0.5);
            this.tweens.add({ targets: glitch, y: glitch.y - 100, alpha: 0, duration: 500, onComplete: () => glitch.destroy() });
        }
        let blast = this.add.circle(target.x, target.y, 40, 0x00ffff, 0.8);
        this.tweens.add({ targets: blast, scale: 6, alpha: 0, duration: 600, onComplete: () => blast.destroy() });
        setTimeout(() => target.clearTint(), 800);
    }

    animateLightning(attacker, target) { let lightning = this.add.graphics(); lightning.lineStyle(6, 0x00ffff, 1); lightning.beginPath(); lightning.moveTo(attacker.x, attacker.y - 50); let midX = (attacker.x + target.x) / 2; let midY = (attacker.y + target.y) / 2 - 100; lightning.lineTo(midX, midY + 50); lightning.lineTo(midX + 30, midY); lightning.lineTo(target.x, target.y - 50); lightning.strokePath(); this.tweens.add({ targets: lightning, alpha: 0, duration: 400, onComplete: () => lightning.destroy() }); }
    animateHeal(target) { let healCircle = this.add.circle(target.x, target.y, 50, 0x2ecc71, 0.5); this.tweens.add({ targets: healCircle, scale: 2, alpha: 0, duration: 800, onComplete: () => healCircle.destroy() }); for(let i=0; i<3; i++) { let plus = this.add.text(target.x + Phaser.Math.Between(-40, 40), target.y, "+", { fontSize: '40px', fill: '#2ecc71', fontStyle: 'bold' }).setOrigin(0.5); this.tweens.add({ targets: plus, y: target.y - 150, alpha: 0, duration: 1000, delay: i * 150, onComplete: () => plus.destroy() }); } }
    animateFlash(target) { let flash = this.add.circle(target.x, target.y, 20, 0xffffff, 1); this.tweens.add({ targets: flash, scale: 20, alpha: 0, duration: 600, ease: 'Expo.easeOut', onComplete: () => flash.destroy() }); target.setTint(0xffffff); setTimeout(() => target.clearTint(), 500); }
    animateSoundWaves(attacker) { for(let i=0; i<3; i++) { let wave = this.add.circle(attacker.x, attacker.y, 20).setStrokeStyle(4, 0xff00ff, 1); this.tweens.add({ targets: wave, scale: 6, alpha: 0, duration: 800, delay: i * 150, ease: 'Sine.easeOut', onComplete: () => wave.destroy() }); } }
    animateGoldShield(attacker) { attacker.setTint(0xffd700); let shield = this.add.circle(attacker.x, attacker.y, 60).setStrokeStyle(6, 0xffd700, 1); this.tweens.add({ targets: shield, scale: 1.3, alpha: 0.2, yoyo: true, repeat: 3, duration: 300, onComplete: () => { shield.destroy(); attacker.clearTint(); } }); }
    animateCodeRain(target) { target.setTint(0x00ff00); for(let i=0; i<6; i++) { let symbols = ['</>', '{}', 'AI', '0101', '&&']; let codeText = symbols[Phaser.Math.Between(0, symbols.length - 1)]; let codeSprite = this.add.text(target.x + Phaser.Math.Between(-60, 60), target.y - Phaser.Math.Between(50, 150), codeText, { fontSize: '28px', fill: '#00ff00', fontStyle: 'bold', stroke: '#000', strokeThickness: 2 }).setOrigin(0.5); this.tweens.add({ targets: codeSprite, y: codeSprite.y + 200, alpha: 0, duration: 800, delay: i * 100, onComplete: () => codeSprite.destroy() }); } let blast = this.add.circle(target.x, target.y, 30, 0x00ff00, 0.6); this.tweens.add({ targets: blast, scale: 4, alpha: 0, duration: 500, onComplete: () => blast.destroy() }); setTimeout(() => target.clearTint(), 600); }
    showFloatingText(text, sprite) { let txt = this.add.text(sprite.x, sprite.y - 100, text, { fontSize: '36px', fill: '#f1c40f', fontStyle: 'bold', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5); this.tweens.add({ targets: txt, y: sprite.y - 200, alpha: 0, duration: 1200, onComplete: () => txt.destroy() }); }
        animateShockwave(attacker, target) {
        // 1. Camera shake for impact
        this.cameras.main.shake(250, 0.015);

        // 2. Create the shockwave ring on the ground
        let shockwave = this.add.circle(attacker.x, attacker.y + 50, 20, 0x00ffff, 0.8);
        shockwave.setStrokeStyle(8, 0xffffff, 1);
        shockwave.setDepth(10); // Make sure it draws over the ground

        // 3. Animate it expanding massively
        this.tweens.add({
            targets: shockwave,
            scale: 15,
            alpha: 0,
            duration: 600,
            ease: 'Cubic.easeOut',
            onComplete: () => shockwave.destroy()
        });

        // 4. Add some flying debris particles
        for(let i=0; i<5; i++) {
            let debris = this.add.circle(attacker.x, attacker.y + 40, Phaser.Math.Between(5, 10), 0x3498db);
            this.tweens.add({
                targets: debris,
                x: attacker.x + Phaser.Math.Between(-150, 150),
                y: attacker.y - Phaser.Math.Between(20, 100),
                alpha: 0,
                duration: 500,
                onComplete: () => debris.destroy()
            });
        }
    }

        endGame(winner) {
        this.isGameOver = true; 
        this.player.setVelocityX(0); this.enemy.setVelocityX(0);
        if (this.syncTimer) this.syncTimer.remove(); 
        
        // ==========================================
        // SAVE COINS AND WINS TO FIREBASE
        // ==========================================
        let winnerName = (winner === 'PLAYER') ? this.p1Name : this.p2Name;
        let modeKey = (this.gameMode === 'online') ? 'online' : 'ai';
        let characterCollection = (modeKey === 'online') ? 'leaderboard_online' : 'leaderboard_ai';
        
        // 1. Update Character Stats (Your existing code)
        db.collection(characterCollection).doc(winnerName).set({
            wins: firebase.firestore.FieldValue.increment(1)
        }, { merge: true });

        // 2. Update USER Stats (Coins & Player Leaderboard)
        let coinsEarned = 0;
        let updatePlayerWin = false;

        if (winner === 'PLAYER') {
            coinsEarned = (this.gameMode === 'online') ? 100 : 50; // 100 for PvP, 50 for AI
            updatePlayerWin = true;
        } else {
            coinsEarned = 10; // 10 consolation coins for losing
            updatePlayerWin = false;
        }

        let userRef = db.collection('users').doc(currentUser);
        let updateData = {
            coins: firebase.firestore.FieldValue.increment(coinsEarned)
        };
        if (updatePlayerWin) {
            updateData.wins = firebase.firestore.FieldValue.increment(1);
        }

        userRef.set(updateData, { merge: true })
        .then(() => { console.log(`✅ ${currentUser} earned ${coinsEarned} coins!`); })
        .catch((error) => { console.error("❌ Error: ", error); });

        // ... (Keep the rest of your endGame code: stopping music, text, etc.)

        try { if (this.fightMusic) this.fightMusic.stop(); } catch (e) {}
        try {
            if (!this.sound.mute) {
                if (winner === 'PLAYER' && this.cache.audio.exists('sfx_win')) this.sound.play('sfx_win', { volume: 0.8 });
                else if (winner === 'ENEMY' && this.cache.audio.exists('sfx_lose')) this.sound.play('sfx_lose', { volume: 0.8 });
            }
        } catch (e) {}

        // ==========================================
        // RANDOM FUNNY TEXTS DICTIONARY
        // ==========================================
        const winTexts = {
            'aadhil': [
                "Aadhil wins! The ESP32 short-circuited the competition.",
                "Aadhil wins! Flawless victory, no debounce needed.",
                "Aadhil Rahman wins! Finally, a 'yes' after 99 rejections!",
                "Aadhil Rahman wins! His proposal for a rematch was actually accepted this time.",
                "Aadhil Rahman wins! He fought like a man who just got rejected and has nothing to lose."
            ],
            'muthalib': [
                "Muthalib wins! Was there any doubt? (Spoiler: No).",
                "Muthalib wins! The confidence alone was enough to KO you.",
                "Muthalib wins! He didn't even need to try, he just showed up."
            ],
            'adhya': [
                "Adhya wins... *yawn*... wake me up when there's a real challenge.",
                "Adhya wins! She slept through the fight and STILL won.",
                "Adhya wins! Rock-paper-scissors, but she just used a pillow."
            ],
            'shifana': [
                "Shifana wins! Say cheese! 📸 That's going viral.",
                "Shifana wins! Got a perfect 4K shot of your defeat.",
                "Shifana wins! Her flash was brighter than your future."
            ],
            'abhinanda': [
                "Abhinanda wins! She literally talked the opponent to defeat.",
                "Abhinanda wins! Trash talk level: Infinite.",
                "Abhinanda wins! You lost just to make her stop talking."
            ],
            'aadhiljunise': [
                "Aadhil Junise wins! Code compiled successfully with 0 errors. GG!",
                "Aadhil Junise wins! Pushed the update to production and broke your face.",
                "Aadhil Junise wins! 3D physics engine > your basic hitboxes."
            ]
        };

        const loseTexts = {
            'aadhil': [
                "Aadhil lost because he spent the whole fight debugging the hitbox.",
                "Aadhil lost. Error 404: Defense not found.",
                "Aadhil Rahman lost... just like his 15th proposal. Time for the 16th!",
                "Aadhil Rahman lost. He got friend-zoned by the hitboxes.",
                "Aadhil Rahman lost. She said 'let's just be friends' to his health bar."
            ],
            'muthalib': [
                "Muthalib lost, but his confidence remains at 100%.",
                "Muthalib lost. He said 'I was just testing your strength, bro'.",
                "Muthalib lost. The aura was there, but the skill was lagging."
            ],
            'adhya': [
                "Adhya fell asleep and forgot to block. Zzz...",
                "Adhya lost. She was dreaming about a better opponent.",
                "Adhya lost. The sandman was her real enemy."
            ],
            'shifana': [
                "Shifana lost, but she got a great shot of the punch that KO'd her.",
                "Shifana lost. Memory card full, couldn't save her health.",
                "Shifana lost. The camera added 10 pounds but took away 50 HP."
            ],
            'abhinanda': [
                "Abhinanda lost, but she is still talking...",
                "Abhinanda lost. Even her trash talk couldn't save her.",
                "Abhinanda lost. The opponent just muted her."
            ],
            'aadhiljunise': [
                "Aadhil Junise lost. Time to check the stack trace and push a hotfix...",
                "Aadhil Junise lost. Forgot to save before starting the fight.",
                "Aadhil Junise lost. The code was spaghetti, and so was his defense."
            ]
        };

        // Helper function to pick a random text
        const getRandomText = (char, isWin) => {
            let dict = isWin ? winTexts : loseTexts;
            if (dict[char]) {
                return dict[char][Math.floor(Math.random() * dict[char].length)];
            }
            return isWin ? `${char.toUpperCase()} WINS!` : `${char.toUpperCase()} LOSES!`;
        };

        let mainText = winner === 'PLAYER' ? `${this.p1Name.toUpperCase()} WINS!` : `${this.p2Name.toUpperCase()} WINS!`;
        let funnyText = winner === 'PLAYER' ? getRandomText(this.p1Name, true) : getRandomText(this.p2Name, true);
        let loserText = winner === 'PLAYER' ? getRandomText(this.p2Name, false) : getRandomText(this.p1Name, false);
        
        this.add.rectangle(512, 288, 1024, 576, 0x000000, 0.85); 
        this.add.text(512, 150, mainText, { fontSize: '64px', fill: '#f1c40f', fontStyle: 'bold' }).setOrigin(0.5);
        
        this.add.text(512, 240, funnyText, { fontSize: '24px', fill: '#2ecc71', fontStyle: 'italic', wordWrap: { width: 800 }, align: 'center' }).setOrigin(0.5);
        this.add.text(512, 300, loserText, { fontSize: '20px', fill: '#e74c3c', wordWrap: { width: 800 }, align: 'center' }).setOrigin(0.5);
        
        let replayBtn = this.add.text(512, 400, 'REPLAY', { fontSize: '32px', fill: '#fff', backgroundColor: '#2ecc71', padding: { x: 20, y: 10 } }).setOrigin(0.5).setInteractive();
        replayBtn.on('pointerdown', () => { 
            this.sound.stopByKey('sfx_win'); this.sound.stopByKey('sfx_lose'); this.sound.stopByKey('bgm_fight');
            this.scene.restart({ p1: this.p1Name, p2: this.p2Name, diff: this.difficulty, mode: this.gameMode }); 
            this.scene.restart({ 
                p1: this.p1Name, 
                p2: this.p2Name, 
                p1Tex: this.p1Tex, // <-- Passes the new costume
                p2Tex: this.p2Tex, // <-- Passes the new costume
                diff: this.difficulty, 
                mode: this.gameMode 
            });
        });       
        let exitBtn = this.add.text(512, 480, 'CHANGE CHARACTERS', { fontSize: '24px', fill: '#fff', backgroundColor: '#e74c3c', padding: { x: 15, y: 10 } }).setOrigin(0.5).setInteractive();
        exitBtn.on('pointerdown', () => { 
            this.sound.stopByKey('sfx_win'); 
            this.sound.stopByKey('sfx_lose');
            this.sound.stopByKey('bgm_fight'); // 👈 ADD THIS LINE
            
            if (this.cache.audio.exists('bgm_menu')) {
                let menuMusic = this.sound.get('bgm_menu');
                if (!menuMusic) menuMusic = this.sound.add('bgm_menu', { loop: true, volume: 0.5 });
                if (!menuMusic.isPlaying) menuMusic.play();
            }
            if (this.gameMode === 'online' && conn) { conn.close(); peer.destroy(); conn = null; peer = null; }
            this.scene.start('CharSelectScene', { mode: this.gameMode });
        });
    }
}

// ==========================================
// INITIALIZE THE GAME
// ==========================================
const config = {
    type: Phaser.AUTO,
    width: 1024,
    height: 576,
    parent: 'game-container',
    // 👇 ADD THIS BLOCK 👇
    dom: {
        createContainer: true
    },
    // 👆 ----------------- 👆
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    input: {
        activePointers: 4 
    },
    physics: {
        default: 'arcade',
        arcade: { gravity: { y: 1000 }, debug: false }
    },
    scene: [BootScene, LoginScene, MainMenu, LobbyScene, CharSelectScene, CostumeSelectScene, DifficultyScene, LeaderboardScene, GameScene]  
};

const game = new Phaser.Game(config);