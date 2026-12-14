<template>
  <div class="player-wrapper">
    <div class="player-stage">
      <movi-player class="player" :src="playItem.src" :controls="true"/>
    </div>
    <div class="player-actions">
      <el-dropdown>
        <el-button bg text icon="MoreFilled" aria-label="外部播放器"/>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item v-for="player in externalPlayers" :key="player.name"
                              @click="openUrl(player.url(playItem))">
              <img :alt="player.name" class="player-icon" :src="player.icon"/>
              {{ player.name }}
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
  </div>
</template>

<script setup>
import 'movi-player'
import iconPotPlayer from '@/icon/icon-PotPlayer.webp'
import iconVLC from '@/icon/icon-VLC.webp'
import iconIINA from '@/icon/icon-IINA.webp'
import iconMPV from '@/icon/icon-MPV.webp'
import iconInfuse from '@/icon/icon-Infuse.png'
import iconDandanPlay from '@/icon/icon-DandanPlay.webp'
import iconAnimacX from '@/icon/icon-AnimacX.webp'
import iconSenPlayer from '@/icon/icon-SenPlayer.webp'

defineProps({playItem: {type: Object, required: true}})
const encode = value => encodeURIComponent(value || '')
const externalPlayers = [
  {name: 'PotPlayer', icon: iconPotPlayer, url: item => `potplayer://${item.src}`},
  {name: 'VLC', icon: iconVLC, url: item => `vlc://${item.src}`},
  {name: 'IINA', icon: iconIINA, url: item => `iina://weblink?url=${encode(item.src)}&mpv_force-media-title=${encode(item.name)}`},
  {name: 'MPV', icon: iconMPV, url: item => `mpvplay://${item.src}&mpv_force-media-title=${encode(item.name)}`},
  {name: 'Infuse', icon: iconInfuse, url: item => `infuse://x-callback-url/play?url=${encode(item.src)}&filename=${encode(item.name)}`},
  {name: '弹弹Play', icon: iconDandanPlay, url: item => `ddplay:${encode(item.src)}|filePath=${encode(item.name)}`},
  {name: 'AnimacX', icon: iconAnimacX, url: item => `anix://openVideo/${encode(item.src)}`},
  {name: 'SenPlayer', icon: iconSenPlayer, url: item => `SenPlayer://x-callback-url/play?url=${encode(item.src)}&name=${encode(item.name)}`}
]
const openUrl = url => window.open(url, '_blank', 'noopener,noreferrer')
</script>

<style scoped>
.player-wrapper {
  width: 100%;
}

.player-stage {
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #000;
}

.player {
  display: block;
  width: 100%;
  height: 100%;
}

.player-actions {
  display: flex;
  justify-content: end;
  margin-top: 8px;
}

.player-icon {
  width: 14px;
  height: 14px;
  margin-right: 6px;
}
</style>
