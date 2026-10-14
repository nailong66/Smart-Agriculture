<script setup>
import { computed, ref } from 'vue';
import { Sprout, UserRound, LockKeyhole, Eye, EyeOff, ArrowRight, ShieldCheck, Leaf, Radio, MapPin } from 'lucide-vue-next';
import SelectMenu from './SelectMenu.vue';
import { roles, authenticateDemo } from './systemData';

defineProps({platformName:{type:String,default:'欧标茶园病虫害智慧防控'}});
const emit = defineEmits(['login']);
const username = ref('admin'), password = ref('admin'), role = ref('admin'), visible = ref(false), error = ref('');
const selectedRole = computed(() => roles.find(item => item.value === role.value));
function login() {
  error.value = '';
  try { emit('login', authenticateDemo(username.value.trim(), password.value, role.value)); }
  catch (reason) { error.value = reason.message || '登录失败，请检查账号、密码和角色。'; }
}
</script>

<template>
  <main class="login-page">
    <header class="login-brand"><Sprout/><span>{{platformName}}</span><small>智慧茶园管理平台</small></header>
    <div class="login-layout">
      <section class="login-intro" aria-label="平台介绍">
        <span class="login-eyebrow"><i/>智慧感知 · 科学防控</span>
        <h1>让每一片茶叶，<br/>都得到精细守护。</h1>
        <p>从田间监测到防控决策，将茶园环境、病虫害诊断与防效评估汇聚在一处。</p>
        <div class="login-garden-art" aria-hidden="true"><div class="login-orbit login-orbit-outer"/><div class="login-orbit login-orbit-inner"/><div class="login-leaf"><Leaf/></div><span class="login-art-tag login-art-tag-one"><Radio/>环境监测</span><span class="login-art-tag login-art-tag-two"><ShieldCheck/>病虫害防控</span><span class="login-art-tag login-art-tag-three"><MapPin/>地块管理</span></div>
        <div class="login-intro-foot"><ShieldCheck/><span>多角色协作，让管理更有序</span></div>
      </section>
      <section class="login-card" aria-labelledby="login-title">
        <div class="login-card-icon"><ShieldCheck/></div>
        <h2 id="login-title">欢迎登录</h2><p class="login-subtitle">选择你的角色，进入茶园管理平台</p>
        <form @submit.prevent="login">
          <label class="login-field"><span>账号</span><div class="login-input"><UserRound/><input v-model="username" aria-label="账号" autocomplete="username" required maxlength="40" @input="error=''"/></div></label>
          <label class="login-field"><span>密码</span><div class="login-input"><LockKeyhole/><input v-model="password" aria-label="密码" :type="visible?'text':'password'" autocomplete="current-password" required @input="error=''"/><button type="button" :aria-label="visible?'隐藏密码':'显示密码'" @click="visible=!visible"><EyeOff v-if="visible"/><Eye v-else/></button></div></label>
          <div class="login-field"><span>角色</span><SelectMenu v-model="role" :options="roles" label="登录角色" id="login-role" variant="map"/><p class="login-role-note"><ShieldCheck/>{{selectedRole.description}}</p></div>
          <p v-if="error" class="login-error" role="alert">{{error}}</p>
          <button class="login-submit" type="submit">登录平台<ArrowRight/></button>
        </form>
      </section>
    </div>
    <footer class="login-footer">欧标茶园 · 病虫害智慧防控</footer>
  </main>
</template>
