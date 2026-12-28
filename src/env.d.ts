declare namespace App {
  interface Locals {
    /** 当前登录的管理员。/admin 下除登录页外一定有值 */
    admin?: { id: number; username: string };
  }
}
