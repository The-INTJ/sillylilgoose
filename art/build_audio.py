"""Render the original scores and sound-effect atlas. Requires Python, NumPy and ffmpeg."""
import io
import json
import wave
import zipfile
import subprocess
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/game/audio"
RATE = 32000
TAU = 2 * np.pi
rng = np.random.default_rng(604)


def time(seconds):
    return np.arange(round(seconds * RATE)) / RATE


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def encode(file, samples, channels, bitrate):
    pcm = (np.clip(samples, -1, 1) * 32767).astype("<i2")
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "s16le",
                    "-ar", str(RATE), "-ac", str(channels), "-i", "pipe:0", "-map_metadata", "-1",
                    "-codec:a", "libmp3lame", "-b:a", bitrate, str(OUT / file)], input=pcm.tobytes(), check=True)


def instrument(name, note, length):
    t = time(length)
    f = hz(note)
    phase = TAU * f * t
    if name == "reed":
        phase += .8 * np.sin(TAU * 4.6 * t) * np.minimum(t, .25)
        wave = np.sin(phase) + .15*np.sin(2*phase) + .075*np.sin(3*phase)
        env = (1-np.exp(-t/.067)) * np.exp(-t/2.8)
    elif name == "felt":
        wave = np.sin(phase) + .45*np.exp(-3*t)*np.sin(2.002*phase) + .16*np.exp(-6*t)*np.sin(3.006*phase)
        wave += .16*np.sin(1.0022*phase)
        env = (1-np.exp(-t/.009))*np.exp(-t/.72)
    elif name == "bell":
        wave = np.sin(phase) + .26*np.exp(-5*t)*np.sin(2.76*phase) + .13*np.exp(-9*t)*np.sin(5.40*phase)
        env = (1-np.exp(-t/.005))*np.exp(-t/.54)
    elif name == "pluck":
        wave = sum(np.exp(-k*t*3)*np.sin(k*phase)/k for k in range(1,7))
        env = (1-np.exp(-t/.008))*np.exp(-t/.48)
    else:
        wave = np.sin(phase) + .24*np.sin(2*phase)
        env = (1-np.exp(-t/.035))*np.exp(-t/1.5)
    return wave * env * np.clip((length-t)/.09,0,1)


# Each line is a bar of the tune, played in order across two sixteen-bar phrases.
HOME = [
    "76 79 81", "79 . 74", "76 72 74", "71 . .", "72 76 79", "81 79 76", "74 71 69", "71 . .",
    "76 79 83", "81 . 79", "76 74 72", "74 . .", "77 76 72", "74 71 67", "72 . 76", "72 . .",
]
POND = [
    "74 . 78 81", "83 81 . 78", "76 . 74 71", "73 . 76 .", "74 78 . 81", "83 . 85 83",
    "81 78 76 .", "73 . . 69", "78 . 81 86", "85 83 . 81", "79 . 78 74", "76 . . 73",
    "79 83 81 79", "78 . 76 73", "74 78 81 .", "74 . . .",
]
HOME_HARMONY = [(48,55,59,64),(43,55,59,62),(45,52,55,60),(40,52,55,59),
                (41,53,57,60),(48,52,55,64),(38,53,57,62),(43,53,59,62),
                (48,55,59,64),(45,55,60,64),(41,53,57,60),(43,55,59,62),
                (41,53,57,64),(43,53,59,62),(48,52,55,60),(43,55,59,62)]
POND_HARMONY = [(50,57,61,66),(47,54,57,62),(43,55,59,62),(45,55,61,64),
                (50,54,57,62),(47,54,59,66),(43,55,59,64),(45,52,57,61),
                (50,57,62,66),(47,54,57,62),(43,55,59,62),(45,55,61,64),
                (43,55,59,64),(45,55,61,64),(50,54,57,62),(45,52,57,61)]


def score(area, melody, harmony, bpm):
    beat = 60/bpm
    meter = len(melody[0].split())
    count = round(2 * len(melody)*meter*beat*RATE)
    mix = np.zeros((count,2), dtype=np.float32)

    def play(bar, offset, voice, pitch, beats, volume, pan=0):
        start = round((bar*meter+offset)*beat*RATE) % count
        wave = instrument(voice,pitch,beats*beat)
        stereo = wave[:,None] * volume * np.sqrt([(1-pan)/2,(1+pan)/2])
        end = min(len(stereo),count-start)
        mix[start:start+end] += stereo[:end]
        if end<len(stereo):
            mix[:len(stereo)-end] += stereo[end:]

    for bar in range(32):
        i = bar % 16
        bass, *chord = harmony[i]
        play(bar,0,"bass",bass,1.7,.25,-.08)
        for j in range(meter):
            offset = j+.5 if area=="pond" else j+.04
            play(bar,offset,"pluck" if area=="pond" else "felt",chord[j%3],1.35,.13,-.33)
        notes = melody[i].split()
        for j, note in enumerate(notes):
            if note==".":
                continue
            length=1
            while j+length<meter and notes[j+length]==".": length+=1
            # A second, softer voice answers the first phrase on its return.
            voice = ("reed" if bar>=16 else "bell") if area=="pond" else ("felt" if bar>=16 else "bell")
            play(bar,j+.015,voice,int(note),length*.91,.23,.14)
        if bar>=16 and i%2==1:
            play(bar,meter-1.45,"bell" if area=="pond" else "pluck",chord[1]+12,.48,.11,.46)
            play(bar,meter-.75,"pluck",chord[0]+12,.66,.10,.32)
    dry=mix.copy()
    for delay,gain in [(.041,.10),(.089,.08),(.147,.06),(.223,.04)]:
        mix+=np.roll(dry[:,::-1],round(delay*RATE),axis=0)*gain
    mix *= .67/np.max(np.abs(mix))
    encode(area+".mp3",mix,2,"96k")


def chirp(lo,hi,duration,grit=0,flutter=0):
    t=time(duration)
    f=lo*(hi/lo)**(t/duration)
    p=TAU*np.cumsum(f)/RATE
    env=np.sin(np.pi*t/duration)**.8
    return (np.sin(p)+grit*np.sin(2*p)) * env * (1-flutter*.5+flutter*.5*np.cos(TAU*26*t))


def hush(length, width=12):
    t=time(length)
    noise=np.convolve(rng.normal(size=len(t)),np.ones(width)/np.sqrt(width),'same')
    return noise*np.minimum(1,t/.009)*np.exp(-4*t/length)*np.minimum(1,(length-t)/.025)


def layer(*parts):
    end=max(round(at*RATE)+len(voice) for at,voice,level in parts)
    out=np.zeros(end)
    for at,voice,level in parts:
        start=round(at*RATE)
        out[start:start+len(voice)] += voice*level
    return out


def export_player_sounds(cues):
    """Individual mono PCM cues for sound editors and game-engine import."""
    with zipfile.ZipFile(ROOT / "art/Frog sounds.zip", "w") as package:
        for name, samples in cues.items():
            raw = io.BytesIO()
            with wave.open(raw, "wb") as wav:
                wav.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
                wav.writeframes((np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes())
            package.writestr(zipfile.ZipInfo(name + ".wav"), raw.getvalue(),
                             compress_type=zipfile.ZIP_DEFLATED)


def foley():
    effects={}
    def add(name,*layers):
        wave=layer(*layers)
        effects[name]=wave/max(1,np.max(np.abs(wave))/.79)
    def chimes(name,notes,space=.10,voice="bell"):
        add(name,*[(i*space,instrument(voice,n,.48),.56-i*.035) for i,n in enumerate(notes)])

    # Soft pad contacts and a higher, shorter call distinguish the player from the pond residents.
    for place, frequency, width in [("wood", 170, 18), ("grass", 116, 6)]:
        for i in range(3):
            add(f"{place}{i}", (0, chirp(frequency+i*6, 62, .07), .30),
                (.020, hush(.07, width), .14), (.052, chirp(475+i*28, 695, .036), .105))
    add("jump", (0, hush(.09, 18), .16), (.01, chirp(335, 718, .13, .19, .42), .40))
    add("land", (0, chirp(173, 77, .09), .41), (.025, hush(.11, 12), .18),
        (.062, chirp(419, 281, .053, .14), .16))
    add("peep", (0, chirp(465, 670, .105, .3, .58), .43),
        (.17, chirp(550, 448, .13, .26, .65), .34))
    add("trill", (0, chirp(318, 496, .27, .48, .86), .40),
        (.32, chirp(512, 384, .15, .35, .76), .37))
    add("sleepyRibbit", (0, chirp(145, 173, .38, .5, .88), .27),
        (.1, hush(.40, 45), .084), (.55, chirp(181, 130, .24, .36, .65), .20))
    add("sleep", (0, hush(.55, 32), .21), (.24, instrument('bell', 76, .75), .29))
    add("wake", (0, chirp(254, 443, .19, .4, .8), .37),
        (.21, chirp(404, 601, .12, .32, .68), .33))
    export_player_sounds(effects)
    add("croak",(0,chirp(248,141,.22,.67,.92),.63),(.31,chirp(230,145,.15,.50,.90),.47))
    add("bubble",(0,chirp(368,809,.08),.52),(.17,chirp(451,1015,.09),.48),(.38,chirp(539,1188,.09),.34))
    add("ember",(0,hush(.103,5),.48),(.21,hush(.043,3),.34),(.38,hush(.14,7),.31))
    add("ignite",(0,hush(.06,3),.48),(.05,hush(.54,26),.45),(.09,chirp(169,282,.20),.21))
    add("douse",(0,hush(.55,7),.40),(.19,chirp(245,89,.32),.22))
    add("warm",(0,chirp(195,228,.34,.18,.32),.39),(.37,chirp(210,177,.24),.28))
    add("door",(0,chirp(201,289,.21,.42,.67),.30),(.20,hush(.09,19),.38),(.23,chirp(151,74,.11),.45))
    add("paper",(0,hush(.10,3),.24),(.10,hush(.22,6),.30))
    add("seed",(0,hush(.14,15),.31),(.09,chirp(242,129,.10),.42))
    add("water",*[(i*.065,chirp(590+i*54,255+i*16,.115),.38-i*.018) for i in range(6)])
    chimes("harvest",[74,78,81,86],.078,"pluck")
    add("reeds",(0,hush(.23,18),.045),(0,instrument("pluck",69,.19),.30),
        (.08,instrument("pluck",74,.19),.26))
    add("weave",(0,hush(.18,8),.27),(.15,hush(.17,7),.21),(.29,instrument("pluck",74,.46),.45))
    add("splash",(0,chirp(390,118,.13),.50),(.035,hush(.31,11),.31),(.19,chirp(431,730,.09),.26))
    add("pet",(0,chirp(255,355,.14,.5,.8),.45),(.19,chirp(320,444,.12,.5,.65),.41))
    chimes("buy",[76,83,88],.095)
    chimes("equip",[71,78],.075,"pluck")
    chimes("pack",[78,71],.075,"pluck")
    chimes("name",[67,71,74,79],.12)
    chimes("letter",[74,81,78],.115)
    chimes("level",[62,69,74,78,81,86],.10)
    chimes("gate",[62,69],.15,"felt")
    chimes("book",[72,76,79,83,79,76],.115)
    add("shelve",(0,hush(.13,8),.21),(.035,chirp(177,82,.09),.35))
    chunks=[]; atlas={}; samples=0
    for name,wave in effects.items():
        atlas[name]=[round(samples/RATE,5),round(len(wave)/RATE,5)]
        pad=np.zeros(round(.09*RATE))
        chunks.extend([wave,pad]); samples+=len(wave)+len(pad)
    encode("sounds.mp3",np.concatenate(chunks),1,"96k")
    (ROOT/"src/game/sound-atlas.json").write_text(json.dumps(atlas,indent=2)+"\n",encoding="utf-8")


if __name__=="__main__":
    OUT.mkdir(parents=True,exist_ok=True)
    score("cottage",HOME,HOME_HARMONY,93)
    score("pond",POND,POND_HARMONY,110)
    foley()
